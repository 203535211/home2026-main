/**
 * Cloudflare Pages Function - Music Proxy & Fallback Provider
 * 路径: /api/music
 * 智能代理外部 Meting API，提供高可用容灾与本地离线高品质歌单
 */

// ============ 上游 API 域名白名单（SSRF / 开放代理防护） ============
// 背景：/api/music 的 api 参数（以及 KV 中管理员保存的 player.api）可由请求方
// 任意指定，旧逻辑只校验 startsWith('http') 就 fetch 并原样返回响应，等于把
// 本站变成开放代理。现改为：只允许下列域名、且必须 https，其余一律忽略并
// 回退到默认上游（保持本接口“永不报错”的容灾设计）。
// 白名单来源（均为代码与后台预设中实际在用的上游，非猜测）：
//   - api.injahow.cn      默认 Meting 源（https://api.injahow.cn/meting/）
//   - api.qijieya.cn      备用 Meting 镜像（https://api.qijieya.cn/meting/）
//   - api.uomg.com        兼容第三方随机热歌源（rand.music）
// 注意：旧版预设的 api.injahow.cn/meting/api 已返回 404，会在 resolveUpstreamApi 中
// 自动迁移为 https://api.injahow.cn/meting/；meting.0000300.xyz 已下线不再使用。
// [DUAL] 播放器配置改走双兼容存储层（KV/D1 由绑定决定），不再直读 KV
import { resolveStorage } from '../_shared/storage.js';
import { verifyAdminToken, extractBearerToken } from '../_shared/auth.js';

const DEFAULT_API = 'https://api.injahow.cn/meting/';
const ALLOWED_API_HOSTS = ['api.injahow.cn', 'api.qijieya.cn', 'api.uomg.com'];

// 校验任意来源的上游地址：合法返回规范化 URL 字符串，非法返回 null
function resolveUpstreamApi(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return null;
    if (!ALLOWED_API_HOSTS.includes(u.hostname)) return null;
    // 自动兼容旧版失效路径：injahow 官方入口已为 /meting/，原 /meting/api 返回 404
    if (u.hostname === 'api.injahow.cn' && u.pathname.replace(/\/+$/, '') === '/meting/api') {
      u.pathname = '/meting/';
    }
    return u.toString();
  } catch (_) {
    return null;
  }
}

const FALLBACK_PLAYLIST = [
  {
    name: "The truth that you leave",
    artist: "Pianoboy高至豪",
    url: "https://music.163.com/song/media/outer/url?id=139774.mp3",
    cover: "https://p1.music.126.net/6y-UleORITEDbvrOLj0QGg==/109951167812543411.jpg",
    lrc: "[00:00.00]The truth that you leave - Pianoboy高至豪"
  },
  {
    name: "使一颗心免于哀伤",
    artist: "知更鸟 / HOYO-MiX / Chevy",
    url: "https://music.163.com/song/media/outer/url?id=2155422573.mp3",
    cover: "https://p1.music.126.net/DqT49u6P48R0k0k10K5V1w==/109951164893701657.jpg",
    lrc: "[00:00.00]使一颗心免于哀伤 - 知更鸟 / HOYO-MiX / Chevy"
  },
  {
    name: "Sunny spot",
    artist: "BURTON",
    url: "https://music.163.com/song/media/outer/url?id=448316828.mp3",
    cover: "https://p2.music.126.net/M_m3pC71_B4r61X9qj3f5Q==/18686200115083549.jpg",
    lrc: "[00:00.00]Sunny spot - BURTON"
  },
  {
    name: "Take Five",
    artist: "JUJU",
    url: "https://music.163.com/song/media/outer/url?id=26217144.mp3",
    cover: "https://p2.music.126.net/0tL5X1fH7gG0y6P0_aYx-w==/109951163162788544.jpg",
    lrc: "[00:00.00]Take Five - JUJU"
  }
];

function upgradeKnownHttps(rawUrl) {
  if (typeof rawUrl !== 'string') return rawUrl;
  return rawUrl
    .replace(/^http:\/\/music\.163\.com\//i, 'https://music.163.com/')
    .replace(/^http:\/\/(p\d+\.music\.126\.net)\//i, 'https://$1/')
    .replace(/^http:\/\/(y\.gtimg\.cn|(?:dl|isure|ws)\.stream\.qqmusic\.qq\.com)\//i, 'https://$1/');
}

function normalizeSongs(list) {
  return list.map(song => {
    if (!song || typeof song !== 'object') return song;
    return {
      ...song,
      url: upgradeKnownHttps(song.url),
      cover: upgradeKnownHttps(song.cover || song.pic || ''),
      pic: upgradeKnownHttps(song.pic || song.cover || '')
    };
  });
}

export async function onRequest(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Expose-Headers': 'X-Music-Fallback',
    'Content-Type': 'application/json'
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(request.url);
  const searchParams = url.searchParams;
  const isTest = searchParams.get('test') === '1';

  // 在线测试模式绕过“播放器已关闭”与缓存策略，须验证管理员身份
  if (isTest) {
    const token = extractBearerToken(request);
    if (!(await verifyAdminToken(token, env))) {
      return new Response(JSON.stringify({ success: false, message: '未授权：请先登录后台管理' }), {
        status: 401,
        headers: {
          ...corsHeaders,
          'Cache-Control': 'no-store'
        }
      });
    }
  }

  // 读取 KV/D1 中存储的播放器配置
  let playerConfig = {
    enabled: false,
    api: DEFAULT_API,
    server: 'netease',
    type: 'playlist',
    id: '7452421335'
  };

  // [DUAL] 经存储层取 player 板块：兼容全部 KV 绑定名扫描规则，且在 D1/双写模式下
  // 自动读当前主存（此前只认 NAV_DATA/NAV_KV 两个绑定名的历史不一致就此消除）
  try {
    const store = resolveStorage(env);
    const storedPlayer = await store.getSection('player');
    if (storedPlayer && typeof storedPlayer === 'object') {
      playerConfig = { ...playerConfig, ...storedPlayer };
    }
  } catch (_) {}

  // 若播放器已在后台关闭（后台「在线测试」带 test=1 时不受此开关拦截）
  if (playerConfig.enabled === false && !isTest) {
    return new Response(JSON.stringify([]), {
      headers: {
        ...corsHeaders,
        'Cache-Control': 'no-cache'
      }
    });
  }

  // 后台「在线测试」优先使用表单传参；前台正常请求优先使用后台已保存的配置
  // （避免前台 bundle 写死的 ?server=netease&type=playlist&id=7452421335 覆盖后台修改）
  const server = isTest
    ? (searchParams.get('server') || playerConfig.server || 'netease')
    : (playerConfig.server || searchParams.get('server') || 'netease');
  const type = isTest
    ? (searchParams.get('type') || playerConfig.type || 'playlist')
    : (playerConfig.type || searchParams.get('type') || 'playlist');
  const id = isTest
    ? (searchParams.get('id') || playerConfig.id || '7452421335')
    : (playerConfig.id || searchParams.get('id') || '7452421335');
  const rawApi = isTest
    ? (searchParams.get('api') || playerConfig.api)
    : (playerConfig.api || searchParams.get('api'));
  const customApi = resolveUpstreamApi(rawApi) || DEFAULT_API;

  // 若配置了自定义静态歌曲，优先使用（测试模式除外）
  if (!isTest && Array.isArray(playerConfig.customSongs) && playerConfig.customSongs.length > 0) {
    return new Response(JSON.stringify(normalizeSongs(playerConfig.customSongs)), {
      headers: {
        ...corsHeaders,
        'Cache-Control': 'public, max-age=60, s-maxage=60'
      }
    });
  }

  // 尝试从 Meting API 拉取解析（去重避免同一失效源重复阻塞）
  const rawApis = [
    customApi,
    'https://api.injahow.cn/meting/',
    'https://api.qijieya.cn/meting/'
  ];
  const targetApis = [];
  const seenApis = new Set();
  for (const api of rawApis) {
    const safeApi = resolveUpstreamApi(api);
    if (safeApi && !seenApis.has(safeApi)) {
      seenApis.add(safeApi);
      targetApis.push(safeApi);
    }
  }

  for (let i = 0; i < targetApis.length; i++) {
    const safeApi = targetApis[i];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), i === 0 ? 3500 : 2500);
    try {
      const targetUrl = new URL(safeApi);
      const isUomg = targetUrl.hostname === 'api.uomg.com';
      if (!isUomg) {
        targetUrl.searchParams.set('server', server);
        targetUrl.searchParams.set('type', type);
        targetUrl.searchParams.set('id', id);
      }

      const resp = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data) && data.length > 0) {
          return new Response(JSON.stringify(normalizeSongs(data)), {
            headers: {
              ...corsHeaders,
              'Cache-Control': isTest ? 'no-store' : 'public, max-age=60, s-maxage=60'
            }
          });
        }
        if (isUomg && data && data.code === 1 && data.data && data.data.url) {
          const item = data.data;
          return new Response(JSON.stringify(normalizeSongs([{
            name: item.name || '热歌推荐',
            artist: item.artistsname || '未知歌手',
            url: item.url,
            cover: item.picurl || '',
            lrc: ''
          }])), {
            headers: {
              ...corsHeaders,
              'Cache-Control': isTest ? 'no-store' : 'public, max-age=60, s-maxage=60'
            }
          });
        }
      }
    } catch (_) {
      // 捕获超时或网络断开异常，继续尝试备用源
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // 任何外部 API 均不可达时，优雅回退到内置高可用经典轻音乐列表，确保 100% 成功返回，永不报错
  return new Response(JSON.stringify(FALLBACK_PLAYLIST), {
    headers: {
      ...corsHeaders,
      'X-Music-Fallback': '1',
      'Cache-Control': 'no-store'
    }
  });
}
