// Apple-苹果ID在线共享 Cloudflare Pages Function: /api/accounts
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
        const { authCode } = body || {};

        // 3. 服务端授权码校验 (支持环境变量 AUTH_CODE，回退默认 20260201)
        const CORRECT_AUTH_CODE = (env && env.AUTH_CODE) ? env.AUTH_CODE : '20260201'; 
        if (authCode !== CORRECT_AUTH_CODE) {
            return new Response(JSON.stringify({ status: false, message: "授权码错误" }), {
                status: 403,
                headers: { 
                    "Content-Type": "application/json",
                    "Access-Control-Allow-Origin": "*"
                }
            });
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

        // 5. 并发请求逻辑 (在 CF Worker 内部执行)
        const fetchPromises = [];
        for (const api of API_ENDPOINTS) {
            const count = api.fetchCount || 1;
            for (let i = 0; i < count; i++) {
                fetchPromises.push(
                    fetch(CORS_PROXY + encodeURIComponent(api.url), {
                        headers: { "User-Agent": "Mozilla/5.0" },
                        signal: AbortSignal.timeout(8000),
                        cf: { cacheTtl: 3600 }
                    }).then(res => {
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        return res.json();
                    }).catch(() => ({ status: false, accounts: [], source: api.source }))
                );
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

        // 7. 返回结果给前端
        return new Response(JSON.stringify({
            status: true,
            accounts: allAccounts,
            timestamp: Date.now()
        }), {
            headers: { 
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            }
        });

    } catch (error) {
        return new Response(JSON.stringify({ status: false, message: "Server Error: " + error.message }), {
            status: 500,
            headers: { 
                "Content-Type": "application/json",
                "Access-Control-Allow-Origin": "*"
            }
        });
    }
}
