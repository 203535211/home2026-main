// 接口层：严格按 PLAN 1.3 契约，只封装 auth / nav / music 三个现有接口
import { LOGIN_PATH } from '../pages'

export function getToken() {
  return localStorage.getItem('wuming_admin_token') || sessionStorage.getItem('wuming_admin_token') || ''
}
export function setToken(token, remember) {
  localStorage.removeItem('wuming_admin_token')
  sessionStorage.removeItem('wuming_admin_token')
  if (token) {
    // [FIX-8] token 恒存 localStorage（remember 与否相同），另镜像一份到 sessionStorage 兼容旧读法。
    // 原实现未勾「记住我」时只存 sessionStorage：某些移动浏览器在整页跳转/标签页回收后
    // sessionStorage 丢失，下一页 guard 的 requireAuth() 读不到 token → 直接踢回登录页
    // （FIX-7 只修了 check() 验活路径，覆盖不到这条）。登录态的存活从此只依赖 localStorage。
    localStorage.setItem('wuming_admin_token', token)
    try { sessionStorage.setItem('wuming_admin_token', token) } catch { /* 忽略 */ }
  }
}
export function clearToken() {
  localStorage.removeItem('wuming_admin_token')
  sessionStorage.removeItem('wuming_admin_token')
}

// [FIX-15] 会话死亡处理：带 token 的请求被服务端明确回 401（凭证无效/过期）时，
// 清 token + 验活标记并整页跳登录页。此前 req() 对 401 无任何处理，保存调用方只把
// 后端 message 弹成错误 toast，人却留在页面里——token 已死、页面靠缓存还能看、
// 什么都存不了的「假登录」僵尸态（Ted 在寄语页点保存实测踩中：页面开着时 token 满
// 24h 到期，FIX-8 的 check() 双探针只守开机验活，守不住这条）。
// 红线（FIX-7/8 防误踢规矩）：只认「服务器明确返回的 HTTP 401」这一种定论；
// fetch 抛错（断网/超时）走调用方原有 catch、非 JSON/5xx/验活 200+false 的双探针
// 路径全部维持现状，绝不因结论不确定清 token 或跳转。
// 实现位置：api.ts 不能反向 import stores/auth.ts（auth.ts 已 import 本文件，
// 会成循环依赖），故清除逻辑在此就地实现，口径与 auth store 的 logout() 对齐：
// clearToken() + 清验活标记（键名与 stores/auth.ts 的 VERIFIED_KEY 同值同义，
// 改名须两处同改）。整页跳转后内存中的 Pinia 状态随页面销毁，不会与本地清除漂移。
const VERIFIED_KEY = 'wuming_auth_verified'
let sessionDeadHandled = false // 模块级防重入：并发多个 401 只处理一次
function handleSessionDead() {
  if (sessionDeadHandled) return
  sessionDeadHandled = true
  clearToken()
  try { localStorage.removeItem(VERIFIED_KEY) } catch { /* 忽略 */ }
  if (!location.pathname.startsWith(LOGIN_PATH)) {
    // 与 guard.loginUrl() 同口径：带回跳路径，重新登录后回到当前页
    const back = location.pathname + location.search
    location.replace(`${LOGIN_PATH}?redirect=${encodeURIComponent(back)}`)
  }
}

async function req(path: string, opts: Record<string, any> = {}) {
  // skipSessionWatch：仅登录调用使用——它自身的 401 是「密码错误」而非会话死亡，
  // 且登录页带着残留旧 token 时 req 也会附带 Authorization，不能被误判触发跳转。
  const { skipSessionWatch = false, headers: optHeaders, ...rest } = opts
  const headers = { 'Content-Type': 'application/json', ...(optHeaders || {}) }
  const t = getToken()
  if (t) headers.Authorization = `Bearer ${t}`
  const res = await fetch(path, { ...rest, headers })
  let json = null
  try { json = await res.json() } catch { /* 非 JSON 响应 */ }
  if (!skipSessionWatch && t && res.status === 401) {
    handleSessionDead()
    // sessionExpired 让调用方识别「已跳转」并静默，不再叠加弹原始 401 的 message
    return { status: res.status, json, sessionExpired: true }
  }
  return { status: res.status, json, sessionExpired: false }
}

export const api = {
  login: (username, password) => req('/api/auth', { method: 'POST', body: JSON.stringify({ username, password }), skipSessionWatch: true }),
  checkAuth: () => req('/api/auth', { method: 'GET' }),
  getNav: () => req('/api/nav', { method: 'GET' }),
  postNav: (body) => req('/api/nav', { method: 'POST', body: JSON.stringify(body) }),
  testMusic: async ({ server, type, id, api }: { server: string; type: string; id: string; api: string }) => {
    const q = new URLSearchParams({ server, type, id, api, test: '1' })
    const t = getToken()
    const res = await fetch(`/api/music?${q.toString()}`, {
      headers: t ? { Authorization: `Bearer ${t}` } : {}
    })
    if (res.status === 401 && t) {
      handleSessionDead()
      throw new Error('登录状态已过期，请重新登录')
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const list = Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : (Array.isArray(data?.songs) ? data.songs : []))
    return {
      list,
      isFallback: res.headers.get('X-Music-Fallback') === '1'
    }
  }
}
