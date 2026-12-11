// [MPA] 「motto」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import MottoView from '@/views/MottoView.vue'
import { bootPage } from '@/lib/boot'

bootPage(MottoView)
