// ==================== 前端基础配置 ====================
// 敏感 API 和授权码已移至 Cloudflare Functions 后端 (/functions/api/accounts.js)

export const VALIDITY_IN_HOURS = 24; // 授权有效期 7 天
export const CACHE_DURATION = 12 * 60 * 60 * 1000; // 24小时本地缓存

// 后端接口地址
export const API_ENDPOINT = '/api/accounts';
