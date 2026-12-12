// Cloudflare Pages Function: /api/accounts
export async function onRequest(context) {
    const { request } = context;
    
    // 1. 仅允许 POST 请求
    if (request.method !== "POST") {
        return new Response(JSON.stringify({ status: false, message: "Method not allowed" }), {
            status: 405,
            headers: { "Content-Type": "application/json" }
        });
    }

    try {
        const body = await request.json();
        const { authCode } = body;

        // 2. 服务端授权码校验 (建议后续通过 Cloudflare 环境变量设置)
        const CORRECT_AUTH_CODE = '20260201'; 
        if (authCode !== CORRECT_AUTH_CODE) {
            return new Response(JSON.stringify({ status: false, message: "授权码错误" }), {
                status: 403,
                headers: { "Content-Type": "application/json" }
            });
        }

        // 3. 敏感 API 配置 (已从前端移至此处，用户无法看到)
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

        // 4. 并发请求逻辑 (在 CF Worker 内部执行)
        const fetchPromises = [];
        for (const api of API_ENDPOINTS) {
            const count = api.fetchCount || 1;
            for (let i = 0; i < count; i++) {
                fetchPromises.push(
                    fetch(CORS_PROXY + encodeURIComponent(api.url), {
                        headers: { "User-Agent": "Mozilla/5.0" },
                        cf: { cacheTtl: 3600 } // 利用 CF 缓存
                    }).then(res => res.json()).catch(e => ({ status: false, accounts: [], source: api.source }))
                );
            }
        }

        const results = await Promise.all(fetchPromises);
        
        // 5. 数据清洗与去重
        const allAccounts = [];
        const uniqueUsernames = new Set();
        const failedSources = [];

        results.forEach((res, index) => {
            if (res && res.status && res.accounts) {
                res.accounts.forEach(acc => {
                    if (!uniqueUsernames.has(acc.username)) {
                        uniqueUsernames.add(acc.username);
                        allAccounts.push(acc);
                    }
                });
            } else {
                // 记录失败来源 (可选)
            }
        });

        // 6. 返回结果给前端 (前端只看到最终的账号列表)
        return new Response(JSON.stringify({
            status: true,
            accounts: allAccounts,
            timestamp: Date.now()
        }), {
            headers: { "Content-Type": "application/json" }
        });

    } catch (error) {
        return new Response(JSON.stringify({ status: false, message: "Server Error: " + error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" }
        });
    }
}
