/**
 * Cloudflare Pages Function - Admin Authentication
 * 路径: /api/auth
 */

import { createAdminToken, verifyAdminToken, timingSafeEqualText, extractBearerToken } from '../_shared/auth.js';
// [FIX-9] 绑定探测全仓统一到存储层这一份：本文件原先私有一份带深扫的 resolveKvNamespace
// 副本，会把 Pages 自带的 ASSETS 绑定误认成 KV（D1 单绑时登录/验活误报 kvBound=true）。
// 存储层现行规则为只认名字：KV = env.KV、D1 = env.DB。
import { resolveKvNamespace, resolveD1 } from '../_shared/storage.js';

const failTableReadyMap = new WeakMap();
const FAIL_TABLE_DDL = `CREATE TABLE IF NOT EXISTS auth_fail (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
)`;

async function ensureFailTable(failDb) {
    let p = failTableReadyMap.get(failDb);
    if (!p) {
        p = failDb.prepare(FAIL_TABLE_DDL).run().catch((err) => {
            failTableReadyMap.delete(failDb);
            throw err;
        });
        failTableReadyMap.set(failDb, p);
    }
    return p;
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

    const { kv, bindingName, envKeys } = resolveKvNamespace(env);
    const safeEnvKeys = envKeys.filter(k => !k.toLowerCase().includes('password') && !k.toLowerCase().includes('secret'));
    const ADMIN_PASSWORD = env?.ADMIN_PASSWORD;

    // [FIX-9] 登录失败计数存储：优先 KV；KV 未绑而 D1（env.DB）在时回退到 D1 的 auth_fail 小表
    //（计数与 600 秒过期语义与 KV 版一致：窗口内失败 ≥8 次锁定）；两边都无时跳过计数（维持现状）。
    const failDb = !kv ? resolveD1(env).db : null;
    async function readFailCount(failKey) {
        if (kv) {
            try {
                return parseInt((await kv.get(failKey)) || '0', 10) || 0;
            } catch (_) { return 0; }
        }
        if (failDb) {
            try {
                await ensureFailTable(failDb);
                const row = await failDb.prepare(`SELECT count, expires_at FROM auth_fail WHERE key = ?`).bind(failKey).first();
                if (!row || Number(row.expires_at) <= Math.floor(Date.now() / 1000)) return 0;
                return Number(row.count) || 0;
            } catch (_) { return 0; }
        }
        return 0;
    }
    async function bumpFailCount(failKey, currentCount) {
        if (kv) {
            try { await kv.put(failKey, String(currentCount + 1), { expirationTtl: 600 }); } catch (_) {}
            return;
        }
        if (failDb) {
            try {
                await ensureFailTable(failDb);
                const nowSec = Math.floor(Date.now() / 1000);
                // 与 KV 版对齐：已过期则从 1 重新计数，未过期则 +1；每次失败都把过期时间顺延 600 秒
                await failDb.prepare(
                    `INSERT INTO auth_fail (key, count, expires_at) VALUES (?, 1, ?)
                     ON CONFLICT(key) DO UPDATE SET
                       count = CASE WHEN expires_at <= ? THEN 1 ELSE count + 1 END,
                       expires_at = ?`
                ).bind(failKey, nowSec + 600, nowSec, nowSec + 600).run();
            } catch (_) {}
        }
    }
    async function clearFailCount(failKey) {
        if (kv) {
            try { await kv.delete(failKey); } catch (_) {}
            return;
        }
        if (failDb) {
            try {
                await ensureFailTable(failDb);
                await failDb.prepare(`DELETE FROM auth_fail WHERE key = ?`).bind(failKey).run();
            } catch (_) {}
        }
    }

    if (request.method === 'POST') {
        // 未配置管理员密码时禁用后台登录，不再使用任何默认密码兜底
        if (!ADMIN_PASSWORD) {
            return new Response(JSON.stringify({
                success: false,
                message: '服务器未配置 ADMIN_PASSWORD，后台登录已禁用。请在 Cloudflare Pages 项目「设置 → 环境变量」中配置 ADMIN_PASSWORD 后重新部署。'
            }), {
                status: 503,
                headers: corsHeaders
            });
        }

        try {
            const body = await request.json();
            const password = body && typeof body === 'object' ? body.password : null;

            if (typeof password !== 'string' || !password) {
                return new Response(JSON.stringify({ success: false, message: '请输入管理员密码' }), {
                    status: 400,
                    headers: corsHeaders
                });
            }

            // 简单防爆破：按来源 IP 计数（存 KV，无 KV 时回退 D1，见上方助手），10 分钟内失败 ≥8 次返回 429；无可用存储时跳过
            const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
            const failKey = `auth_fail:${clientIp}`;
            const failCount = await readFailCount(failKey);
            if (failCount >= 8) {
                return new Response(JSON.stringify({ success: false, message: '登录失败次数过多，请 10 分钟后再试' }), {
                    status: 429,
                    headers: corsHeaders
                });
            }

            if (await timingSafeEqualText(password, ADMIN_PASSWORD)) {
                // 登录成功，清除失败计数并签发带 HMAC 签名、12 小时过期的会话凭证
                await clearFailCount(failKey);
                const token = await createAdminToken(env);

                return new Response(JSON.stringify({
                    success: true,
                    message: '登录成功',
                    token: token,
                    kvBound: Boolean(kv),
                    bindingName: bindingName,
                    envKeys: safeEnvKeys,
                    isDefaultPassword: false,
                    tip: null
                }), {
                    status: 200,
                    headers: corsHeaders
                });
            } else {
                await bumpFailCount(failKey, failCount);
                return new Response(JSON.stringify({ success: false, message: '密码错误，请重试' }), {
                    status: 401,
                    headers: corsHeaders
                });
            }
        } catch (e) {
            return new Response(JSON.stringify({ success: false, message: '请求格式异常' }), {
                status: 400,
                headers: corsHeaders
            });
        }
    }

    // GET 验证 token 是否有效
    if (request.method === 'GET') {
        const token = extractBearerToken(request);

        if (!token) {
            return new Response(JSON.stringify({ authenticated: false, kvBound: Boolean(kv) }), { headers: corsHeaders });
        }

        if (await verifyAdminToken(token, env)) {
            return new Response(JSON.stringify({
                authenticated: true,
                kvBound: Boolean(kv),
                bindingName: bindingName,
                envKeys: safeEnvKeys
            }), { headers: corsHeaders });
        }

        return new Response(JSON.stringify({ authenticated: false, kvBound: Boolean(kv) }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ message: 'Method Not Allowed' }), {
        status: 405,
        headers: corsHeaders
    });
}
