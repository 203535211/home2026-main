// [MPA] 「player」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import PlayerView from '@/views/PlayerView.vue'
import { bootPage } from '@/lib/boot'

bootPage(PlayerView)
