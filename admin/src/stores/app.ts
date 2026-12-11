/**
 * Application State Store
 * Manages global UI state including sidebar, loading indicators, and toast notifications
 *
 * [home2026 适配说明] 本文件主体（侧边栏/移动端开关、loading 计数、Toast 全套、
 * withLoading/withLoadingAndError、reset）为 Sub2API 上游原代码（commit 见 NOTICE.md）。
 * 删除：上游版本检查与公开设置等业务接口调用。
 * 新增：siteName 固定为「无名导航站」；theme 状态（键 admin_theme，兼容旧键
 * wuming_admin_theme，默认浅色 [FIX-12]，含一次性迁移，见下方 resolveInitialTheme）
 * ——行为源自 home2026 旧后台 ui store。
 */

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Toast, ToastType } from '@/types'
import { i18n } from '@/i18n'

// [FIX-12] 主题默认浅色 + 一次性迁移：旧版本默认深色，本机多半已存 dark 值，光改默认值
// 看不到变化。版本标记 admin_theme_default_v=2 不存在时，清掉 admin_theme /
// wuming_admin_theme 两个旧键一次并落标记；之后用户手动切换的偏好正常持久、不再被清。
// 判断口径与入口内联脚本（scripts/gen-entries.mjs 的 THEME_SCRIPT，首屏前执行）保持一致。
function resolveInitialTheme(): string {
  try {
    if (!localStorage.getItem('admin_theme_default_v')) {
      localStorage.removeItem('admin_theme')
      localStorage.removeItem('wuming_admin_theme')
      localStorage.setItem('admin_theme_default_v', '2')
    }
  } catch { /* localStorage 不可用时忽略，按默认浅色走 */ }
  return localStorage.getItem('admin_theme') || localStorage.getItem('wuming_admin_theme') || 'light'
}

export const useAppStore = defineStore('app', () => {
  // ==================== State ====================

  const sidebarCollapsed = ref<boolean>(false)
  const mobileOpen = ref<boolean>(false)
  const sidebarScrollTop = ref<number>(0)
  const loading = ref<boolean>(false)
  const toasts = ref<Toast[]>([])
  const siteName = ref<string>('无名导航站')
  const siteLogo = ref<string>('')
  const theme = ref<string>(resolveInitialTheme())

  function applyTheme(): void {
    document.documentElement.classList.toggle('dark', theme.value === 'dark')
  }

  function toggleTheme(): void {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    localStorage.setItem('admin_theme', theme.value)
    applyTheme()
  }

  // Auto-incrementing ID for toasts
  let toastIdCounter = 0

  // ==================== Computed ====================

  const hasActiveToasts = computed(() => toasts.value.length > 0)

  const loadingCount = ref<number>(0)

  // ==================== Actions ====================

  /**
   * Toggle sidebar collapsed state
   */
  function toggleSidebar(): void {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  /**
   * Set sidebar collapsed state explicitly
   * @param collapsed - Whether sidebar should be collapsed
   */
  function setSidebarCollapsed(collapsed: boolean): void {
    sidebarCollapsed.value = collapsed
  }

  /**
   * Toggle mobile sidebar open state
   */
  function toggleMobileSidebar(): void {
    mobileOpen.value = !mobileOpen.value
  }

  /**
   * Set mobile sidebar open state explicitly
   * @param open - Whether mobile sidebar should be open
   */
  function setMobileOpen(open: boolean): void {
    mobileOpen.value = open
  }

  /**
   * Set global loading state
   * @param isLoading - Whether app is in loading state
   */
  function setLoading(isLoading: boolean): void {
    if (isLoading) {
      loadingCount.value++
    } else {
      loadingCount.value = Math.max(0, loadingCount.value - 1)
    }
    loading.value = loadingCount.value > 0
  }

  /**
   * Show a toast notification
   * @param type - Type of toast (success, error, info, warning)
   * @param message - Toast message content
   * @param duration - Auto-dismiss duration in ms (undefined = no auto-dismiss)
   * @returns Toast ID for manual dismissal
   */
  function showToast(type: ToastType, message: string, duration?: number): string {
    const id = `toast-${++toastIdCounter}`
    const toast: Toast = {
      id,
      type,
      message,
      duration,
      startTime: duration !== undefined ? Date.now() : undefined
    }

    toasts.value.push(toast)

    // Auto-dismiss if duration is specified
    if (duration !== undefined) {
      setTimeout(() => {
        hideToast(id)
      }, duration)
    }

    return id
  }

  /**
   * Show a success toast
   * @param message - Success message
   * @param duration - Auto-dismiss duration in ms (default: 2000)
   */
  function showSuccess(message: string, duration: number = 2000): string {
    return showToast('success', message, duration)
  }

  /**
   * Show an error toast
   * @param message - Error message
   * @param duration - Auto-dismiss duration in ms (default: 3000)
   */
  function showError(message: string, duration: number = 3000): string {
    return showToast('error', message, duration)
  }

  /**
   * Show an info toast
   * @param message - Info message
   * @param duration - Auto-dismiss duration in ms (default: 2000)
   */
  function showInfo(message: string, duration: number = 2000): string {
    return showToast('info', message, duration)
  }

  /**
   * Show a warning toast
   * @param message - Warning message
   * @param duration - Auto-dismiss duration in ms (default: 3000)
   */
  function showWarning(message: string, duration: number = 3000): string {
    return showToast('warning', message, duration)
  }

  /**
   * Hide a specific toast by ID
   * @param id - Toast ID to hide
   */
  function hideToast(id: string): void {
    const index = toasts.value.findIndex((t) => t.id === id)
    if (index !== -1) {
      toasts.value.splice(index, 1)
    }
  }

  /**
   * Clear all toasts
   */
  function clearAllToasts(): void {
    toasts.value = []
  }

  /**
   * Execute an async operation with loading state
   * Automatically manages loading indicator
   * @param operation - Async operation to execute
   * @returns Promise resolving to operation result
   */
  async function withLoading<T>(operation: () => Promise<T>): Promise<T> {
    setLoading(true)
    try {
      return await operation()
    } finally {
      setLoading(false)
    }
  }

  /**
   * Execute an async operation with loading and error handling
   * Shows error toast on failure
   * @param operation - Async operation to execute
   * @param errorMessage - Custom error message (optional)
   * @returns Promise resolving to operation result or null on error
   */
  async function withLoadingAndError<T>(
    operation: () => Promise<T>,
    errorMessage?: string
  ): Promise<T | null> {
    setLoading(true)
    try {
      return await operation()
    } catch (error) {
      const message =
        errorMessage ||
        (error as { message?: string }).message ||
        i18n.global.t('common.unknownError')
      showError(message)
      return null
    } finally {
      setLoading(false)
    }
  }

  /**
   * Reset app state to defaults
   * Useful for cleanup or testing
   */
  function reset(): void {
    sidebarCollapsed.value = false
    loading.value = false
    loadingCount.value = 0
    toasts.value = []
  }

  return {
    sidebarCollapsed,
    mobileOpen,
    sidebarScrollTop,
    loading,
    toasts,
    siteName,
    siteLogo,
    theme,
    hasActiveToasts,
    toggleSidebar,
    setSidebarCollapsed,
    toggleMobileSidebar,
    setMobileOpen,
    setLoading,
    showToast,
    showSuccess,
    showError,
    showInfo,
    showWarning,
    hideToast,
    clearAllToasts,
    withLoading,
    withLoadingAndError,
    reset,
    applyTheme,
    toggleTheme
  }
})
