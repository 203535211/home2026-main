// [home2026 适配] 国际化框架沿用 Sub2API 上游（vue-i18n），但语言包只保留
// 上游通用组件（DataTable/Pagination/ConfirmDialog/EmptyState/LoadingSpinner/Select 等）
// 实际用到的键；上游业务文案已随业务页删除。本后台界面文案以中文为主。
import { createI18n } from 'vue-i18n'
import zh from './locales/zh'
import en from './locales/en'

export const i18n = createI18n({
  legacy: false,
  locale: 'zh',
  fallbackLocale: 'en',
  messages: { zh, en }
})

export function getLocale(): string {
  const loc = i18n.global.locale as unknown as { value?: string } | string
  return typeof loc === 'string' ? loc : (loc?.value || 'zh')
}

export default i18n
