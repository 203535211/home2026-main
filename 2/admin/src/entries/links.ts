// [MPA] 「links」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import LinksView from '@/views/LinksView.vue'
import { bootPage } from '@/lib/boot'

bootPage(LinksView)
