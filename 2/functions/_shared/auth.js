/**
 * Shared admin authentication helpers for Cloudflare Pages Functions.
 * 路径: functions/_shared/auth.js（下划线目录不会被 Pages 注册为路由）
 *
 * Token 格式: base64url(JSON payload).base64url(HMAC-SHA256 签名)
 * - payload: { sub: 'admin', iat: <秒>, exp: <秒> }，有效期 24 小时
 * - 签名密钥: env.ADMIN_PASSWORD；未配置时创建与验证都会失败
 */

export const ADMIN_TOKEN_TTL_SECONDS = 24 * 60 * 60;

function base64UrlEncodeBytes(bytes) {
    let binary = '';
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeText(text) {
    return base64UrlEncodeBytes(new TextEncoder().encode(text));
}

function base64UrlDecodeToBytes(segment) {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function base64UrlDecodeToText(segment) {
    return new TextDecoder().decode(base64UrlDecodeToBytes(segment));
}

// 恒定时间比较，避免签名比对的时序侧信道
function timingSafeEqualBytes(a, b) {
    if (a.length !== b.length) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a[i] ^ b[i];
    }
    return diff === 0;
}

/**
 * 恒定时间比较两个字符串（先做 SHA-256 摘要，避免长度差异泄露）。
 */
export async function timingSafeEqualText(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') {
        return false;
    }
    const enc = new TextEncoder();
    const [da, db] = await Promise.all([
        crypto.subtle.digest('SHA-256', enc.encode(a)),
        crypto.subtle.digest('SHA-256', enc.encode(b))
    ]);
    return timingSafeEqualBytes(new Uint8Array(da), new Uint8Array(db));
}

/**
 * 从请求的 Authorization 头提取 Bearer token，格式不符返回空字符串。
 */
export function extractBearerToken(request) {
    const authHeader = request?.headers?.get('Authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : '';
}

function getAdminSecret(env) {
    const secret = env?.ADMIN_PASSWORD;
    return typeof secret === 'string' && secret.length > 0 ? secret : null;
}

async function importHmacKey(secret) {
    return crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
    );
}

async function signPayloadSegment(secret, payloadSegment) {
    const key = await importHmacKey(secret);
    const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payloadSegment));
    return new Uint8Array(signature);
}

/**
 * 创建管理员 token。未配置 ADMIN_PASSWORD 时返回 null。
 */
export async function createAdminToken(env) {
    const secret = getAdminSecret(env);
    if (!secret) {
        return null;
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    const payload = {
        sub: 'admin',
        iat: nowSeconds,
        exp: nowSeconds + ADMIN_TOKEN_TTL_SECONDS
    };
    const payloadSegment = base64UrlEncodeText(JSON.stringify(payload));
    const signature = await signPayloadSegment(secret, payloadSegment);
    return `${payloadSegment}.${base64UrlEncodeBytes(signature)}`;
}

/**
 * 验证管理员 token：签名（恒定时间比较）、sub 与过期时间都必须通过。
 * 未配置 ADMIN_PASSWORD 时一律返回 false。
 */
export async function verifyAdminToken(token, env) {
    const secret = getAdminSecret(env);
    if (!secret || !token || typeof token !== 'string') {
        return false;
    }
    const parts = token.split('.');
    if (parts.length !== 2) {
        return false;
    }
    const [payloadSegment, signatureSegment] = parts;

    try {
        const expectedSignature = await signPayloadSegment(secret, payloadSegment);
        const actualSignature = base64UrlDecodeToBytes(signatureSegment);
        if (!timingSafeEqualBytes(expectedSignature, actualSignature)) {
            return false;
        }

        const payload = JSON.parse(base64UrlDecodeToText(payloadSegment));
        if (payload.sub !== 'admin') {
            return false;
        }
        const nowSeconds = Math.floor(Date.now() / 1000);
        if (typeof payload.exp !== 'number' || payload.exp <= nowSeconds) {
            return false;
        }
        return true;
    } catch (_) {
        return false;
    }
}
