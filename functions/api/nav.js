/**
 * Cloudflare Pages Function - Navigation Data & KV Storage
 * 路径: /api/nav
 * 支持 Cloudflare KV 智能自动扫描绑定: NAV_DATA / NAV_KV / KV / NAV 或任意自定义 KV 变量名
 */

import { verifyAdminToken, extractBearerToken } from '../_shared/auth.js';
// [DUAL] 存储层：KV/D1 双兼容，模式由实际绑定决定（绑定决定模式，无开关）。
// KV 绑定探测规则已原样搬入 storage.js 的 resolveKvNamespace，绑定兼容不变。
import { resolveStorage, ConflictError } from '../_shared/storage.js';

// 保存请求体大小上限：512KB，超限直接拒绝，避免异常大 payload 写入 KV
const MAX_BODY_BYTES = 512 * 1024;

// URL 协议校验：只允许 http/https 或站内相对路径（拒绝 // 协议相对路径），
// 链接类字段可按需允许 mailto:/tel:；javascript:、data: 等一律置空
function cleanUrl(value, { allowMailto = false } = {}) {
    if (typeof value !== 'string') return value;
    const v = value.trim();
    if (v === '') return v;
    if ((v.startsWith('/') && !v.startsWith('//')) || v.startsWith('#')) return v;
    if (/^https?:\/\//i.test(v)) return v;
    if (allowMailto && /^(mailto:|tel:)/i.test(v)) return v;
    return '';
}

// 对列表项里的 URL 类字段逐个做协议校验（只处理 url/link/href，不动 icon 等字段）
function cleanItemUrls(item) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    for (const key of ['url', 'link', 'href']) {
        if (typeof item[key] === 'string') {
            item[key] = cleanUrl(item[key], { allowMailto: true });
        }
    }
    return item;
}

function asArray(value) {
    return Array.isArray(value) ? value : [];
}

function asPlainObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
}

export async function onRequest(context) {
    const { request, env } = context;

    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Content-Type': 'application/json'
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    // [DUAL] 解析存储上下文（绑定决定模式）与诊断信息
    const store = resolveStorage(env);
    const bindingName = store.kvBindingName;
    const safeEnvKeys = store.envKeys.filter(k => !k.toLowerCase().includes('password') && !k.toLowerCase().includes('secret'));

    // 1. 读取导航数据 (公开接口，边缘极速响应)
    if (request.method === 'GET') {
        // 诊断信息（KV 绑定名、环境变量名清单）只对携带有效管理员 token 的请求返回，
        // 公开访客的响应里不再附带，避免暴露本站配置了哪些环境变量/密钥
        const reqToken = extractBearerToken(request);
        const isAdmin = reqToken ? await verifyAdminToken(reqToken, env) : false;

        try {
            // [DUAL] 经存储层读取：facade 已含主读、副存兜底读、懒播种与读修复
            const result = store.available ? await store.getConfig() : null;
            // [DUAL] 存储诊断字段仅出现在带有效 token 的管理员响应里，公开响应形状不变
            const diag = isAdmin ? { bindingName: bindingName, envKeys: safeEnvKeys, ...(await store.storageDiag()) } : {};
            const readSource = store.sourceForRead();
            const readFromD1 = readSource === 'cloudflare_d1' || readSource === 'dual_d1_primary';

            if (result) {
                return new Response(JSON.stringify({
                    success: true,
                    source: readSource,
                    kvBound: Boolean(store.kv),
                    ...diag,
                    data: result.data,
                    message: readFromD1
                        ? (isAdmin
                            ? `已成功连接 Cloudflare D1 数据库 (绑定名: ${store.d1BindingName})${store.mode === 'dual' ? '，KV 双写同步中' : ''}`
                            : '已成功连接 Cloudflare D1 数据库')
                        : (isAdmin
                            ? `已成功连接 Cloudflare KV 边缘数据库 (变量名: ${bindingName})`
                            : '已成功连接 Cloudflare KV 边缘数据库')
                }), {
                    headers: {
                        ...corsHeaders,
                        'Cache-Control': isAdmin ? 'private, no-store' : 'public, max-age=30, s-maxage=60'
                    }
                });
            }

            // 若存储虽绑定但尚未保存过云端配置，或未绑定
            const primaryIsD1 = store.primaryDriver && store.primaryDriver.kind === 'd1';
            return new Response(JSON.stringify({
                success: true,
                source: store.available ? (primaryIsD1 ? 'cloudflare_d1_empty' : 'cloudflare_kv_empty') : 'default',
                kvBound: Boolean(store.kv),
                ...diag,
                message: store.available
                    ? (primaryIsD1
                        ? (isAdmin
                            ? `D1 已成功绑定 (${store.d1BindingName})，当前尚未保存过云端数据，前端将展示默认配置，保存后即可写入云端。`
                            : 'D1 已成功绑定，当前尚未保存过云端数据，前端将展示默认配置，保存后即可写入云端。')
                        : (isAdmin
                            ? `KV 已成功绑定 (${bindingName})，当前尚未保存过云端数据，前端将展示默认配置，保存后即可写入云端。`
                            : 'KV 已成功绑定，当前尚未保存过云端数据，前端将展示默认配置，保存后即可写入云端。'))
                    : '未检测到 Cloudflare KV 命名空间绑定。'
            }), {
                headers: corsHeaders
            });
        } catch (error) {
            const diag = isAdmin ? { bindingName: bindingName, envKeys: safeEnvKeys } : {};
            return new Response(JSON.stringify({
                success: false,
                source: 'error',
                kvBound: Boolean(store.kv),
                ...diag,
                error: '读取导航数据失败'
            }), {
                status: 500,
                headers: corsHeaders
            });
        }
    }

    // 2. 保存导航数据 (需管理员身份认证)
    if (request.method === 'POST') {
        const token = extractBearerToken(request);

        if (!token) {
            return new Response(JSON.stringify({ success: false, message: '未授权：请先登录后台管理' }), {
                status: 401,
                headers: corsHeaders
            });
        }

        if (!(await verifyAdminToken(token, env))) {
            return new Response(JSON.stringify({ success: false, message: '授权凭证无效或已过期' }), {
                status: 401,
                headers: corsHeaders
            });
        }

        try {
            // 先按原文读取并做大小限制，再解析 JSON，避免超大或非法 payload 直接进入组装逻辑
            const rawBody = await request.text();
            if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
                return new Response(JSON.stringify({ success: false, message: '提交内容过大（上限 512KB），已拒绝保存' }), {
                    status: 413,
                    headers: corsHeaders
                });
            }

            let body;
            try {
                body = JSON.parse(rawBody);
            } catch (_) {
                return new Response(JSON.stringify({ success: false, message: '请求格式异常：JSON 解析失败' }), {
                    status: 400,
                    headers: corsHeaders
                });
            }
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
                return new Response(JSON.stringify({ success: false, message: '请求格式异常：需要 JSON 对象' }), {
                    status: 400,
                    headers: corsHeaders
                });
            }

            if (!store.available) {
                return new Response(JSON.stringify({
                    success: false,
                    kvBound: false,
                    bindingName: null,
                    message: 'Cloudflare 存储尚未注入！请在 Pages 控制台「设置 -> 绑定」添加 KV 命名空间绑定，或添加 D1 数据库绑定（变量名保持默认 DB 即可，系统会自动识别），并在「部署」页面点击「重新部署 (Redeploy)」生效。'
                }), {
                    status: 200,
                    headers: corsHeaders
                });
            }

            // [DUAL] 管理动作：手动触发 D1 播种检查（仅管理员，token 已在上方验证）。
            // 非 dual 模式下返回 not_applicable；不进入下方的配置组装逻辑。
            if (body.action === 'seed_d1') {
                const seed = await store.runSeedCheck();
                const diag = await store.storageDiag();
                return new Response(JSON.stringify({
                    success: true,
                    action: 'seed_d1',
                    ...diag,
                    seedState: seed.seedState,
                    dualPhase: seed.dualPhase,
                    message: seed.seedState === 'verified'
                        ? 'D1 播种已完成并通过回读校验，D1 已转为主读。'
                        : (seed.seedState === 'not_applicable'
                            ? '当前不是双绑模式，无需播种。'
                            : `播种检查已执行，当前播种状态：${seed.seedState}（详见诊断）。`)
                }), {
                    status: 200,
                    headers: corsHeaders
                });
            }

            // [FIX-4] 管理动作：切换主存储（顶栏 D1/KV 胶囊开关的后端入口，仅管理员，token 已验证）。
            // 绑定决定可用范围，override 决定双绑时谁当主；安全规则（播种门、全量双写+双边回读校验、
            // 失败不切换）全部在存储层 setPrimary 内执行，这里只做参数校验与结果翻译。
            if (body.action === 'set_primary') {
                const target = body.primary;
                if (target !== 'd1' && target !== 'kv') {
                    return new Response(JSON.stringify({
                        success: false,
                        action: 'set_primary',
                        message: 'primary 参数无效：仅支持 "d1" 或 "kv"'
                    }), {
                        status: 400,
                        headers: corsHeaders
                    });
                }
                const res = await store.setPrimary(target);
                const diag = await store.storageDiag();
                return new Response(JSON.stringify({
                    success: res.ok,
                    action: 'set_primary',
                    source: store.sourceForRead(),
                    ...diag,
                    ...(res.ok ? {} : { error: res.error }),
                    message: res.ok
                        ? `主存储已切换为 ${target === 'd1' ? 'D1' : 'KV'}${store.mode === 'dual' ? '，双写保持开启，两边数据已校验一致' : ''}。`
                        : (res.error || '主存储切换失败')
                }), {
                    status: res.ok ? 200 : 400,
                    headers: corsHeaders
                });
            }

            // 版本比对（乐观锁）：仅当客户端带 baseUpdatedAt 时启用，与主存现有数据的 updatedAt 不一致
            // 说明期间已被其他页面保存过，返回 409 让前端提示刷新，避免并发保存整表互相覆盖。
            // [DUAL] 比对已下沉到存储层 saveConfig（驱动层校验，冲突抛 ConflictError），
            // 在下方保存调用处捕获并翻译成本响应体，字段与此前逐字一致。
            // 旧客户端不带该字段，保持原有直接保存行为。

            // 字段校验与清洗：数组字段非数组一律兜底为空数组；对象字段非对象一律忽略走默认；
            // URL 类字段做协议校验，javascript: 等非法协议置空（详见 cleanUrl）
            const linksArr = asArray(Array.isArray(body.links) ? body.links : body.sites).map(cleanItemUrls);
            const sitesArr = asArray(Array.isArray(body.sites) ? body.sites : body.links).map(cleanItemUrls);
            const socialsArr = asArray(body.socials).map(cleanItemUrls);
            const categoriesArr = asArray(body.categories);
            const announcementObj = asPlainObject(body.announcement);
            if (announcementObj) {
                for (const key of ['link', 'url']) {
                    if (typeof announcementObj[key] === 'string') announcementObj[key] = cleanUrl(announcementObj[key], { allowMailto: true });
                }
            }
            const settingsObj = asPlainObject(body.settings);
            if (settingsObj && typeof settingsObj.favicon === 'string') {
                settingsObj.favicon = cleanUrl(settingsObj.favicon);
            }
            const wallpaperObj = asPlainObject(body.wallpaper);
            if (wallpaperObj && typeof wallpaperObj.customUrl === 'string') {
                wallpaperObj.customUrl = cleanUrl(wallpaperObj.customUrl);
            }
            const mottoObj = asPlainObject(body.motto);
            const footerObj = asPlainObject(body.footer) || (settingsObj && asPlainObject(settingsObj.footer));
            if (footerObj && typeof footerObj.url === 'string') {
                footerObj.url = cleanUrl(footerObj.url, { allowMailto: true });
            }
            const playerObj = asPlainObject(body.player);
            if (playerObj) {
                playerObj.style = playerObj.style === 'capsule' ? 'capsule' : 'classic';
                playerObj.mode = (playerObj.mode === 'random' || playerObj.mode === 'single') ? playerObj.mode : 'order';
                if (typeof playerObj.api === 'string') {
                    playerObj.api = cleanUrl(playerObj.api);
                }
            }
            if (playerObj && Array.isArray(playerObj.customSongs)) {
                playerObj.customSongs = playerObj.customSongs.map(song => {
                    if (!song || typeof song !== 'object' || Array.isArray(song)) return song;
                    for (const key of ['url', 'cover', 'pic']) {
                        if (typeof song[key] === 'string') {
                            song[key] = cleanUrl(song[key]);
                        }
                    }
                    if (typeof song.lrc === 'string') {
                        const trimmedLrc = song.lrc.trim();
                        if (/^(\/\/|https?:\/\/)/i.test(trimmedLrc) || (!trimmedLrc.startsWith('[') && /^[a-z][a-z0-9+.-]*:/i.test(trimmedLrc))) {
                            song.lrc = cleanUrl(trimmedLrc);
                        }
                    }
                    return song;
                });
            }
            const faviconRaw = body.favicon || (settingsObj && settingsObj.favicon) || '/images/icon/favicon.ico';

            // 写入 Cloudflare KV
            const dataToStore = {
                links: linksArr,
                socials: socialsArr,
                categories: categoriesArr,
                sites: sitesArr,
                announcement: announcementObj,
                settings: settingsObj,
                webTitle: body.webTitle || (settingsObj && settingsObj.siteTitle) || '无名の导航站-新一代的安全导航',
                favicon: typeof faviconRaw === 'string' ? cleanUrl(faviconRaw) : '/images/icon/favicon.ico',
                enableLoadingScreen: body.enableLoadingScreen !== undefined
                    ? body.enableLoadingScreen
                    : (settingsObj && settingsObj.enableLoadingScreen !== undefined)
                        ? settingsObj.enableLoadingScreen
                        : true,
                wallpaper: wallpaperObj || {
                    type: 'default',
                    customUrl: ''
                },
                motto: mottoObj || {
                    hello: 'Hello World !',
                    text: '一个建立于 21 世纪的小站，存活于互联网的边缘',
                    siteTitle: '52wa.top'
                },
                footer: footerObj || {
                    startYear: '2012',
                    author: '爱云网络科技',
                    url: 'https://beian.miit.gov.cn'
                },
                player: playerObj || {
                    enabled: true,
                    dock: true,
                    style: 'classic',
                    mode: 'order',
                    api: 'https://api.injahow.cn/meting/',
                    server: 'netease',
                    type: 'playlist',
                    id: '7452421335',
                    volume: 0.7,
                    autoplay: false
                },
                // 自定义代码注入（CSS/JS）：代码原文保存，禁止做 URL 清洗或 HTML 转义；
                // 非字符串（缺失/null/其他类型）一律存空字符串
                customCss: typeof body.customCss === 'string' ? body.customCss : '',
                customJs: typeof body.customJs === 'string' ? body.customJs : '',
                updatedAt: new Date().toISOString()
            };

            // [DUAL] 经存储层保存：模式由绑定决定（KV / D1 / 双写），乐观锁在驱动层校验
            let saveResult;
            try {
                saveResult = await store.saveConfig(dataToStore, {
                    baseUpdatedAt: (typeof body.baseUpdatedAt === 'string' && body.baseUpdatedAt) ? body.baseUpdatedAt : undefined
                });
            } catch (saveErr) {
                if (saveErr instanceof ConflictError || (saveErr && saveErr.code === 'CONFLICT')) {
                    return new Response(JSON.stringify({
                        success: false,
                        conflict: true,
                        currentUpdatedAt: saveErr.currentUpdatedAt ?? null,
                        message: '云端数据已被其他页面更新，请刷新后台加载最新数据后重试'
                    }), {
                        status: 409,
                        headers: corsHeaders
                    });
                }
                throw saveErr;
            }

            const writeSource = store.sourceForWrite();
            const writeToD1 = writeSource === 'cloudflare_d1' || writeSource === 'dual_d1_primary';
            const primaryBindingName = writeToD1 ? store.d1BindingName : bindingName;
            return new Response(JSON.stringify({
                success: true,
                source: writeSource,
                kvBound: Boolean(store.kv),
                bindingName: primaryBindingName,
                updatedAt: dataToStore.updatedAt,
                // [DUAL] 仅 dual 门已开且副存（KV）同步失败时出现，保存本身已成功
                ...(saveResult && saveResult.storageWarning ? { storageWarning: saveResult.storageWarning } : {}),
                message: writeToD1
                    ? (saveResult && saveResult.storageWarning
                        ? `全站配置已成功发布同步至 Cloudflare D1 数据库 (${primaryBindingName})！KV 副本本次同步失败，已标记待自愈。`
                        : `全站配置已成功发布同步至 Cloudflare D1 数据库 (${primaryBindingName})${store.mode === 'dual' ? '，KV 副本已双写同步' : ''}！全球节点已实时生效。`)
                    : `全站配置已成功发布同步至 Cloudflare KV 边缘数据库 (${bindingName})！全球节点已实时生效。`
            }), {
                status: 200,
                headers: corsHeaders
            });
        } catch (e) {
            return new Response(JSON.stringify({
                success: false,
                message: '保存失败: ' + e.message
            }), {
                status: 500,
                headers: corsHeaders
            });
        }
    }

    return new Response(JSON.stringify({ message: 'Method Not Allowed' }), {
        status: 405,
        headers: corsHeaders
    });
}
