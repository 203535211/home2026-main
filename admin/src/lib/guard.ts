// [MPA] 登录守卫（共享小模块，替代原 vue-router 全局守卫）：
// 每个受保护页面的入口在挂载前调用 requireAuth() —— 无 token 立即整页跳登录页并带回跳路径，
// 不渲染页面内容（与 SPA 守卫「未登录不见内页」的语义一致，只是改走真实页面跳转）。
import { getToken } from './api'
import { LOGIN_PATH, ADMIN_BASE } from '../pages'

// 登录页地址：带 redirect 参数（当前页完整路径），登录成功后回跳原页面
export function loginUrl(): string {
  const back = location.pathname + location.search
  return `${LOGIN_PATH}?redirect=${encodeURIComponent(back)}`
}

export function requireAuth(): boolean {
  if (getToken()) return true
  location.replace(loginUrl())
  return false
}

// 登录成功后的回跳目标：只允许 /admin/ 内部路径（防开放重定向），非法/缺失回退概览
export function redirectTarget(fallback: string = ADMIN_BASE): string {
  const r = new URLSearchParams(location.search).get('redirect') || ''
  return r.startsWith(ADMIN_BASE) && !r.startsWith(LOGIN_PATH) ? r : fallback
}

// 已登录时访问登录页 → 直接回跳（等价 SPA 守卫对 public 路由的处理）
export function redirectIfAuthed(): boolean {
  if (!getToken()) return false
  location.replace(redirectTarget())
  return true
}
