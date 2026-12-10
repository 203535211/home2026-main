// [MPA] 「settings」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import SettingsView from '@/views/SettingsView.vue'
import { bootPage } from '@/lib/boot'

bootPage(SettingsView)
