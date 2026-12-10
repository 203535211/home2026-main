// [home2026] UI 适配 store：保持旧后台 useUiStore().toast(msg, type) 调用习惯，
// 底层直接委托 Sub2API 上游 app store 的 Toast 实现；另管 KV 诊断弹窗开关与主题代理。
import { defineStore } from 'pinia'
import { useAppStore } from './app'

export const useUiStore = defineStore('ui', {
  state: () => ({ kvDiagOpen: false }),
  getters: {
    toasts: () => useAppStore().toasts,
    theme: () => useAppStore().theme,
    collapsed: () => useAppStore().sidebarCollapsed
  },
  actions: {
    toast(msg: string, type: string = 'info') {
      const app = useAppStore()
      const clean = typeof msg === 'string' ? msg.replace(/^[✅✔☑️\s]+/, '') : msg
      if (type === 'success') app.showSuccess(clean)
      else if (type === 'error') app.showError(clean)
      else if (type === 'warning') app.showWarning(clean)
      else app.showInfo(clean)
    },
    applyTheme() { useAppStore().applyTheme() },
    toggleTheme() { useAppStore().toggleTheme() }
  }
})
