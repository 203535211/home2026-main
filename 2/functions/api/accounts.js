// Apple-苹果ID在线共享 Cloudflare Pages Function: /api/accounts
import { timingSafeEqualText } from '../_shared/auth.js';
import { resolveKvNamespace } from '../_shared/storage.js';

const ACCOUNTS_CACHE_KEY = 'accounts_cache_v1';
const ACCOUNTS_CACHE_TTL_MS = 60 * 1000;
const MAX_FETCH_PER_SOURCE = 3;

export async function onRequest(context) {
    const { request, env } = context;
    
    // 1. 处理 OPTIONS 预检请求
    if (request.method === "OPTIONS") {
        return new Response(null, {
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "POST, OPTIONS",
                "Access-Control-Allow-Headers": "Content-Type"
            }
        });
    }

    // 2. 仅允许 POST 请求
    if (request.method !== "POST") {
        return new Response(JSON.stringify({ status: false, message: "Method not allowed" }), {
            status: 405,
            headers: { 
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            }
        });
    }

    try {
        let body;
        try {
            body = await request.json();
        } catch (_) {
            return new Response(JSON.stringify({ status: false, message: "请求格式异常" }), {
                status: 400,
                headers: {
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*"
                }
            });
        }
        const authCode = body && typeof body === 'object' ? body.authCode : null;

        // 3. 服务端授权码校验 (支持环境变量 AUTH_CODE，兼容兜底 20260201，恒定时间比对 + IP 失败限流)
        const jsonHeaders = {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store"
        };
        const { kv } = resolveKvNamespace(env);
        const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
        const failKey = `accounts_fail:${clientIp}`;
        let failCount = 0;
        if (kv) {
            try {
                failCount = parseInt((await kv.get(failKey)) || '0', 10) || 0;
            } catch (_) {}
        }
        if (failCount >= 12) {
            return new Response(JSON.stringify({ status: false, message: "尝试次数过多，请 10 分钟后再试" }), {
                status: 429,
                headers: jsonHeaders
            });
        }

        const CORRECT_AUTH_CODE = (env && env.AUTH_CODE) ? String(env.AUTH_CODE) : '20260201';
        if (typeof authCode !== 'string' || !(await timingSafeEqualText(authCode, CORRECT_AUTH_CODE))) {
            if (kv) {
                try { await kv.put(failKey, String(failCount + 1), { expirationTtl: 600 }); } catch (_) {}
            }
            return new Response(JSON.stringify({ status: false, message: "授权码错误" }), {
                status: 403,
                headers: jsonHeaders
            });
        }
        if (kv && failCount > 0) {
            try { await kv.delete(failKey); } catch (_) {}
        }

        // 优先命中 KV 60 秒短缓存，避免短时间重复点击并发放大上游代理请求
        if (kv) {
            try {
                const cached = await kv.get(ACCOUNTS_CACHE_KEY, { type: 'json' });
                if (cached && typeof cached.timestamp === 'number' && Array.isArray(cached.accounts)
                    && Date.now() - cached.timestamp < ACCOUNTS_CACHE_TTL_MS) {
                    return new Response(JSON.stringify({
                        status: true,
                        accounts: cached.accounts,
                        timestamp: cached.timestamp
                    }), { headers: jsonHeaders });
                }
            } catch (_) {}
        }

        // 4. 敏感 API 配置 (已从前端移至此处，防爬取)
        const API_ENDPOINTS = [
            { url: 'https://apple.yundian6.com/shareapi/M0P4apINa0', source: '苹果云点' },
            { url: 'https://haoged.top/shareapi/id', source: '好哥' },
            { url: 'https://idd.kk520520.net/shareapi/XMmhtnFjzL', source: 'Unlocks' },
            { url: 'https://maddy.id/shareapi/iWUmoDQhFg', source: 'maddy' },
            { url: 'https://id.renoapp.vip/shareapi/ZjJI77axBI', source: 'Renoapp' },
            { url: 'https://appstore.autos/shareapi/EzhGxYWHQO/', source: 'Appstore Autos' },
            { url: 'https://10086id.com/shareapi/7H5fJ8oaQw', source: '10086id' },
            { url: 'https://yfsmtxtbd.eu.org/shareapi/fSRGcWUYVI', source: 'yfsmtxtbd' },
            { url: 'https://getid.ne.world/shareapi/KnIQpcPWGo', source: '互联网收集1' },
            { url: 'https://apple.fnbaidu.com/shareapi/ihfhfb45', source: '互联网收集2', fetchCount: 15 },
            { url: 'https://applo.cc/s/132/bdwqj?format=json', source: '互联网收集3' },
            { url: 'https://meiqudd.com/shareapi/1', source: '互联网收集4' },
            { url: 'https://idd888.com/shareapi/1', source: 'IDD888', fetchCount: 20 }
        ];

        const CORS_PROXY = 'https://cors.199994.xyz/t/d20f5356996818d79805005d7ce73123e62cd23fcee18d267ffd3b814795bd11/?url=';

        // 5. 并发请求逻辑 (在 CF Worker 内部执行，收敛单源重试次数避开子请求配额红线)
        const fetchPromises = [];
        for (const api of API_ENDPOINTS) {
            const count = Math.min(MAX_FETCH_PER_SOURCE, Math.max(1, api.fetchCount || 1));
            for (let i = 0; i < count; i++) {
                fetchPromises.push((async () => {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 4500);
                    try {
                        const res = await fetch(CORS_PROXY + encodeURIComponent(api.url), {
                            signal: controller.signal,
                            headers: { "User-Agent": "Mozilla/5.0" },
                            cf: { cacheTtl: 3600 }
                        });
                        if (!res.ok) return { status: false, accounts: [], source: api.source };
                        return await res.json();
                    } catch (_) {
                        return { status: false, accounts: [], source: api.source };
                    } finally {
                        clearTimeout(timeoutId);
                    }
                })());
            }
        }

        const results = await Promise.all(fetchPromises);
        
        // 6. 数据清洗与去重
        const allAccounts = [];
        const uniqueUsernames = new Set();

        results.forEach((res) => {
            if (res && res.status && res.accounts) {
                res.accounts.forEach(acc => {
                    if (!uniqueUsernames.has(acc.username)) {
                        uniqueUsernames.add(acc.username);
                        allAccounts.push(acc);
                    }
                });
            }
        });

        const nowTs = Date.now();
        if (kv && allAccounts.length > 0) {
            try {
                await kv.put(ACCOUNTS_CACHE_KEY, JSON.stringify({ accounts: allAccounts, timestamp: nowTs }), { expirationTtl: 120 });
            } catch (_) {}
        }

        // 7. 返回结果给前端
        return new Response(JSON.stringify({
            status: true,
            accounts: allAccounts,
            timestamp: nowTs
        }), {
            headers: jsonHeaders
        });

    } catch (_) {
        return new Response(JSON.stringify({ status: false, message: "服务暂时不可用，请稍后重试" }), {
            status: 500,
            headers: {
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            }
        });
    }
}
