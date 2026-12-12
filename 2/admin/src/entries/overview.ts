// [MPA] 「overview」页入口：守卫与挂载走共享 boot（见 src/lib/boot.ts）。
import OverviewView from '@/views/OverviewView.vue'
import { bootPage } from '@/lib/boot'

bootPage(OverviewView)
