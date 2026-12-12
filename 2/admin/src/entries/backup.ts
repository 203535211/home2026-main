// [MPA] 「backup」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import BackupView from '@/views/BackupView.vue'
import { bootPage } from '@/lib/boot'

bootPage(BackupView)
