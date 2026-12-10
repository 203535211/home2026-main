import { defineStore } from 'pinia'
import { api, getToken, setToken, clearToken } from '../lib/api'
import { useUiStore } from './ui'

// [FIX-7] 验活标记：值 = 已验活 token 的指纹（token 的 payload 段，每次签发的 token
// 都不同）。MPA 每页整页加载都会跑 boot 验活，若每次都向服务端验活，生产环境里任何
// 一次验活请求异常都会把有效会话误判失效并清 token 踢回登录页。验活成功一次后，后续
// 页面直接放行，不再重复掷骰子；token 更换（重新登录）指纹不同，会重新验活。
// [FIX-8] 标记改存 localStorage（原存 sessionStorage）：某些移动浏览器整页跳转后
// sessionStorage 丢失，标记随之消失、短路失效，每页又重新验活——与 token 只存
// sessionStorage 是同一类故障。标记与 token 同放 localStorage、同生共死；指纹键控
// 保证换 token 自动失效，不会因为改存长效存储而放行未验活的新 token。
const VERIFIED_KEY = 'wuming_auth_verified'
function tokenFingerprint(token: string): string {
  return token ? token.split('.')[0] || token : ''
}
function markVerified(token: string) {
  try { localStorage.setItem(VERIFIED_KEY, tokenFingerprint(token)) } catch { /* 忽略 */ }
}
function isVerified(token: string): boolean {
  if (!token) return false
  try { return localStorage.getItem(VERIFIED_KEY) === tokenFingerprint(token) } catch { return false }
}
function clearVerified() {
  try { localStorage.removeItem(VERIFIED_KEY) } catch { /* 忽略 */ }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: getToken(),
    username: localStorage.getItem('wuming_admin_username') || 'admin',
    kvBound: false, bindingName: '', envKeys: [] as string[]
  }),
  getters: { isAuthed: (s) => !!s.token },
  actions: {
    async login(username: string, password: string, remember?: boolean) {
      const { status, json } = await api.login(username || 'admin', password)
      if (status === 200 && json && json.success && json.token) {
        this.token = json.token
        this.username = username || 'admin'
        setToken(json.token, remember)
        // [FIX-8] 登录响应本身即 token 有效性证明：立即写验活标记，
        // 落地页 boot 的 check() 直接短路，不再多发一次可能被网络干扰的验活请求。
        markVerified(json.token)
        localStorage.setItem('wuming_admin_username', this.username)
        this.kvBound = !!json.kvBound; this.bindingName = json.bindingName || ''; this.envKeys = json.envKeys || []
        return { ok: true }
      }
      const msg = status === 429 ? '登录失败次数过多，请稍后再试'
        : status === 503 ? '服务端未配置 ADMIN_PASSWORD'
        : (json && json.message) || '密码错误'
      return { ok: false, msg }
    },
    // 单次验活探测，三态结论：
    //  'ok'      服务端明确回 {authenticated:true} → 同步 KV 信息并写验活标记；
    //  'denied'  服务端明确回 {authenticated:false}（JSON 定论）；
    //  'unknown' 响应非 JSON / 结构异常（边缘挑战页、错误页等）或网络异常 → 结论不确定。
    async probeAuth(): Promise<'ok' | 'denied' | 'unknown'> {
      try {
        const { json } = await api.checkAuth()
        if (json && json.authenticated === true) {
          this.kvBound = !!json.kvBound; this.bindingName = json.bindingName || ''; this.envKeys = json.envKeys || []
          markVerified(this.token)
          return 'ok'
        }
        if (json && json.authenticated === false) return 'denied'
        return 'unknown'
      } catch { /* 网络异常 → 结论不确定 */ return 'unknown' }
    },
    // 静默验活：已有 token 时调用。
    // [FIX-7] 结论三分，避免单次验活异常毁掉整个会话：明确 true → 标记放行；
    // 非 JSON/结构异常/网络异常 → 不确定：不清 token、不踢人、也不标记，留到下一页重试。
    // [FIX-8] 明确 false 也不再立即处决：Authorization 头在传输中被代理/边缘瞬时剥掉时，
    // 服务端同样回 {authenticated:false}（假阴性）。先延迟约 600ms 用全新 fetch 复核一次，
    // 两次都明确 false 才认定 token 失效、清 token；复核回 true（probeAuth 已标记）或
    // 不确定结论都放行。force=true 时跳过已验活标记强制重新探测（KV 诊断弹窗「重新探测」
    // 用），同样走复核保护。
    async check(force = false) {
      if (!this.token) return false
      if (!force && isVerified(this.token)) return true
      const first = await this.probeAuth()
      if (first !== 'denied') return true
      await sleep(600)
      const second = await this.probeAuth()
      if (second !== 'denied') return true
      this.logout()
      return false
    },
    logout() {
      this.token = ''
      clearToken()
      clearVerified()
      useUiStore().toast('已退出登录', 'info')
    }
  }
})
