// [MPA] 每页共享启动逻辑（替代原 main.ts + vue-router）：
// 受保护页：先过登录守卫（无 token 整页跳登录页，不挂载）→ 挂载 PageShell（布局+当前页视图）
// → 挂载后静默验活一次（等价 SPA 守卫的 auth.check()：token 被服务端判失效则清 token 并跳登录页）。
// 登录页：public 模式，不守卫、不验活。
// 主题：入口 HTML 内联脚本已在首屏前应用 admin_theme，此处 applyTheme() 与之保持一致即可。
import { createApp, type Component } from 'vue'
import { createPinia } from 'pinia'
import PageShell from '@/components/layout/PageShell.vue'
import LoginShell from '@/components/layout/LoginShell.vue'
import i18n from '@/i18n'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { requireAuth, loginUrl } from './guard'
import '@/style.css'

export function bootPage(view: Component): void {
  if (!requireAuth()) return
  const app = createApp(PageShell, { view })
  app.use(createPinia())
  app.use(i18n)
  useAppStore().applyTheme()
  app.mount('#app')
  // 静默验活：网络异常时 check() 返回 true（不登出），仅服务端明确判失效才跳登录
  const auth = useAuthStore()
  auth.check().then((ok) => {
    if (!ok) location.replace(loginUrl())
  })
}

export function bootLogin(view: Component): void {
  const app = createApp(LoginShell, { view })
  app.use(createPinia())
  app.use(i18n)
  useAppStore().applyTheme()
  app.mount('#app')
}
