// [MPA] 「socials」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import SocialsView from '@/views/SocialsView.vue'
import { bootPage } from '@/lib/boot'

bootPage(SocialsView)
