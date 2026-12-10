// [MPA] 「wallpaper」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import WallpaperView from '@/views/WallpaperView.vue'
import { bootPage } from '@/lib/boot'

bootPage(WallpaperView)
