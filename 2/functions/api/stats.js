/**
 * Cloudflare Pages Function
 * 路径: /api/stats
 * 采用 GraphQL 接口获取多账号统计数据
 */

import { resolveKvNamespace } from '../_shared/storage.js';

const DAILY_QUOTA = 100000;

// 结果短缓存：monitor 页是面向访客公开的（调用时不带管理员 token），无法用管理员鉴权收口，
// 改为把聚合结果在 KV 里缓存 300 秒，避免每次访客请求都直打 Cloudflare GraphQL API 被刷量放大
const STATS_CACHE_KEY = 'stats_cache_v1';
const STATS_CACHE_TTL_MS = 300 * 1000;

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

    // 优先读 KV 短缓存：命中且未超过 300 秒时直接返回，不再请求上游 GraphQL
    const { kv } = resolveKvNamespace(env);
    if (kv) {
        try {
            const cached = await kv.get(STATS_CACHE_KEY, { type: 'json' });
            if (cached && typeof cached.cachedAt === 'number' && cached.payload
                && Date.now() - cached.cachedAt < STATS_CACHE_TTL_MS) {
                return new Response(JSON.stringify(cached.payload), { headers: corsHeaders });
            }
        } catch (_) {}
    }

    const accountsConfig = env?.ACCOUNTS;

    if (!accountsConfig) {
        return new Response(
            JSON.stringify({ 
                success: false,
                error: 'Configuration Missing', 
                message: 'ACCOUNTS environment variable is not set in Cloudflare Pages. Format: name1:id1:token1,name2:id2:token2' 
            }),
            { status: 200, headers: corsHeaders }
        );
    }

    const accounts = accountsConfig.split(',').map(config => {
        const parts = config.trim().split(':');
        if (parts.length !== 3) {
            return null;
        }
        return {
            name: parts[0],
            accountId: parts[1],
            apiToken: parts[2]
        };
    }).filter(Boolean);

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
        const promises = accounts.map(account => 
            getCloudflareUsage(account.accountId, account.apiToken)
                .then(stats => ({
                    name: account.name,
                    stats: stats
                }))
                .catch(error => {
                    return {
                        name: account.name,
                        // 不再把上游 GraphQL 的原始报错透传给前端，统一泛化文案
                        error: "数据暂时不可用"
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

        const payload = {
            success: true,
            timestamp: new Date().toISOString(),
            data: finalData
        };

        // 计算成功后写入 KV 短缓存（TTL 略大于有效期，过期由 cachedAt 判断兜底）
        if (kv) {
            try {
                await kv.put(STATS_CACHE_KEY, JSON.stringify({ cachedAt: Date.now(), payload }), { expirationTtl: 360 });
            } catch (_) {}
        }

        return new Response(JSON.stringify(payload), {
            headers: corsHeaders
        });
    } catch (error) {
        return new Response(
            JSON.stringify({
                success: false,
                error: 'Server Error',
                // 不再透传内部/上游原始报错信息
                message: '服务暂时不可用，请稍后重试'
            }),
            { status: 200, headers: corsHeaders }
        );
    }
}

async function getCloudflareUsage(AccountID, APIToken) {
    const API = "https://api.cloudflare.com/client/v4/graphql";
    const now = new Date();
    const startTime = new Date(now);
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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    let result;
    try {
        const response = await fetch(API, {
            method: "POST",
            signal: controller.signal,
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${APIToken}`
            },
            body: JSON.stringify({ query, variables })
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        result = await response.json();
    } finally {
        clearTimeout(timeoutId);
    }
    if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].message);
    }

    const accountData = result?.data?.viewer?.accounts?.[0];
    if (!accountData) {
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
}
