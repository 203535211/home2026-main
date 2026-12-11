/**
 * Cloudflare Pages Function
 * 路径: /api/stats
 * 采用 GraphQL 接口获取多账号统计数据
 */

// 每日配额硬编码，与前端保持一致
const DAILY_QUOTA = 100000; 

export async function onRequest(context) {
    const { env, request } = context;
    
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    const accountsConfig = env.ACCOUNTS;

    if (!accountsConfig) {
        return new Response(
            JSON.stringify({ 
                success: false,
                error: 'Configuration Missing', 
                message: 'ACCOUNTS environment variable is not set. Format: name1:id1:token1,name2:id2:token2' 
            }),
            { status: 200, headers: corsHeaders }
        );
    }

    // 解析 ACCOUNTS 环境变量: name1:id1:token1,name2:id2:token2
    const accounts = accountsConfig.split(',').map(config => {
        const parts = config.trim().split(':');
        if (parts.length !== 3) {
            console.error(`Invalid account config part: ${config}`);
            return null;
        }
        return {
            name: parts[0],
            accountId: parts[1],
            apiToken: parts[2]
        };
    }).filter(a => a !== null);

    if (accounts.length === 0) {
        return new Response(
            JSON.stringify({ 
                success: false,
                error: 'Configuration Error', 
                message: 'No valid account configurations found in ACCOUNTS variable.' 
            }),
            { status: 200, headers: corsHeaders }
        );
    }

    try {
        // 并行获取所有账号的使用数据
        const promises = accounts.map(account => 
            getCloudflareUsage(account.accountId, account.apiToken)
                .then(stats => ({
                    name: account.name,
                    stats: stats
                }))
                .catch(error => {
                    console.error(`Error fetching data for ${account.name}:`, error);
                    return {
                        name: account.name,
                        error: error.message || "Unknown error"
                    };
                })
        );

        const results = await Promise.all(promises);
        
        const finalData = results.map(result => {
            if (result.error) {
                return {
                    name: result.name,
                    error: result.error
                };
            }

            const totalRequests = result.stats.total;
            const quotaPercent = ((totalRequests / DAILY_QUOTA) * 100).toFixed(2);

            return {
                name: result.name,
                workersRequests: result.stats.workers,
                pagesRequests: result.stats.pages,
                totalRequests: totalRequests,
                dailyQuota: DAILY_QUOTA,
                quotaPercent: quotaPercent,
                remainingQuota: DAILY_QUOTA - totalRequests
            };
        });

        return new Response(JSON.stringify({
            success: true,
            timestamp: new Date().toISOString(),
            data: finalData
        }), {
            headers: corsHeaders
        });
    } catch (error) {
        return new Response(
            JSON.stringify({ 
                success: false,
                error: 'Server Error', 
                message: error.message 
            }),
            { status: 200, headers: corsHeaders }
        );
    }
}

/**
 * 获取单个 Cloudflare 账号的 Workers 和 Pages 使用量
 */
async function getCloudflareUsage(AccountID, APIToken) {
    const API = "https://api.cloudflare.com/client/v4/graphql";
    const now = new Date();
    const startTime = new Date(now);
    // Cloudflare 的统计数据通常基于 UTC，所以我们使用 UTC 0 点作为每日重置点
    startTime.setUTCHours(0, 0, 0, 0); 

    const query = `
    query getBillingMetrics($AccountID: String!, $filter: AccountWorkersInvocationsAdaptiveFilter_InputObject) {
        viewer {
            accounts(filter: {accountTag: $AccountID}) {
                pagesFunctionsInvocationsAdaptiveGroups(limit: 1000, filter: $filter) {
                    sum { requests }
                }
                workersInvocationsAdaptive(limit: 10000, filter: $filter) {
                    sum { requests }
                }
            }
        }
    }`;

    const variables = {
        AccountID: AccountID,
        filter: {
            datetime_geq: startTime.toISOString(),
            datetime_leq: now.toISOString()
        }
    };

    try {
        const response = await fetch(API, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${APIToken}`
            },
            body: JSON.stringify({ query, variables })
        });

        const result = await response.json();
        if (result.errors && result.errors.length > 0) {
            throw new Error(result.errors[0].message);
        }

        const accountData = result?.data?.viewer?.accounts?.[0];
        if (!accountData) {
            // 如果查询不到数据，返回 0
            return { pages: 0, workers: 0, total: 0 };
        }

        const sumRequests = (arr) => arr?.reduce((t, i) => t + (i?.sum?.requests || 0), 0) || 0;

        const pages = sumRequests(accountData.pagesFunctionsInvocationsAdaptiveGroups);
        const workers = sumRequests(accountData.workersInvocationsAdaptive);

        return {
            pages,
            workers,
            total: pages + workers
        };
    } catch (error) {
        // 捕获网络或解析错误
        console.error('GraphQL Fetch Error:', error);
        throw error;
    }
}
