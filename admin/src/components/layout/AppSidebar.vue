<template>
  <aside
    class="sidebar"
    :class="[
      sidebarCollapsed ? 'w-[72px]' : 'w-64',
      { '-translate-x-full lg:translate-x-0': !mobileOpen }
    ]"
  >
    <!-- Logo/Brand（结构源自 Sub2API 上游 AppSidebar） -->
    <div class="sidebar-header" :class="{ 'sidebar-header-collapsed': sidebarCollapsed }">
      <a
        href="/admin/"
        class="sidebar-logo flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl shadow-glow transition-opacity hover:opacity-80"
        @click="handleMenuItemClick('')"
      >
        <img v-if="!logoError" :src="logoSrc" alt="Logo" class="h-full w-full object-contain" @error="logoError = true" />
        <span v-else data-logo-fallback class="flex h-full w-full items-center justify-center bg-primary-600 text-base font-bold text-white">{{ siteInitial }}</span>
      </a>
      <div class="sidebar-brand" :class="{ 'sidebar-brand-collapsed': sidebarCollapsed }" :aria-hidden="sidebarCollapsed ? 'true' : 'false'">
        <a
          href="/admin/"
          class="sidebar-brand-title text-lg font-bold text-gray-900 transition-colors hover:text-primary-600 dark:text-white dark:hover:text-primary-400"
          @click="handleMenuItemClick('')"
        >
          {{ siteName }}
        </a>
        <span class="text-[11px] font-medium uppercase tracking-[0.18em] text-gray-400 dark:text-dark-500">Admin Console</span>
      </div>
    </div>

    <!-- Navigation（[FIX-3] 改为分组结构：小号灰色组标题 + 组内菜单，组划分见 script 中 navGroups；
         菜单名与顺序保持现名不变，网站列表管理的计数徽标保留；[FIX-19] 社交菜单加同款计数徽标） -->
    <nav ref="sidebarNavRef" class="sidebar-nav scrollbar-hide">
      <div v-for="group in navGroups" :key="group.title" class="sidebar-section">
        <div
          class="sidebar-section-title"
          :class="{ 'sidebar-section-title-collapsed': sidebarCollapsed }"
          :aria-hidden="sidebarCollapsed ? 'true' : 'false'"
        >
          <span
            class="sidebar-section-title-text"
            :class="{ 'sidebar-section-title-text-collapsed': sidebarCollapsed }"
          >{{ group.title }}</span>
        </div>
        <a
          v-for="item in group.items"
          :key="item.slug"
          :href="pageHref(item.slug)"
          class="sidebar-link mb-1"
          :class="{ 'sidebar-link-active': isActive(item.slug), 'sidebar-link-collapsed': sidebarCollapsed }"
          :title="sidebarCollapsed ? item.label : undefined"
          @click="handleMenuItemClick(item.slug)"
        >
          <component :is="item.icon" class="h-5 w-5 flex-shrink-0" />
          <span class="sidebar-label" :class="{ 'sidebar-label-collapsed': sidebarCollapsed }" :aria-hidden="sidebarCollapsed ? 'true' : 'false'">{{ item.label }}</span>
          <span
            v-if="menuBadgeCount(item.slug) > 0 && !sidebarCollapsed"
            class="ml-auto rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-300"
          >{{ menuBadgeCount(item.slug) }}</span>
        </a>
      </div>
    </nav>

    <!-- [FIX-3] 底部管理员信息卡（参照 Ted 另一个项目侧边栏底部）：圆形首字头像 + 管理员 +
         Cloudflare Pages 副行 + 右侧退出登录（接现有 authStore.logout）。折叠态只显示头像。
         [FIX-24] 管理员卡下方原 FIX-20/22 的存储状态（先行后卡）已按 Ted 定版整体换成网络延迟行
         （学同项目截图：扁平行 + 右侧胶囊），见下方模板；存储状态仍在顶栏胶囊/存储诊断里看，不受影响。
         注：此处不是 FIX-2 删掉的「深色模式/收起」区块，那两项不加回来。 -->
    <div class="border-t border-gray-100 p-3 dark:border-dark-800">
      <div
        class="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2.5 dark:bg-dark-800/70"
        :class="{ 'justify-center px-0': sidebarCollapsed }"
      >
        <div class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-600 text-sm font-semibold text-white shadow-sm">
          {{ userInitial }}
        </div>
        <div v-if="!sidebarCollapsed" class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-gray-800 dark:text-gray-100">管理员</p>
          <p class="truncate text-xs text-gray-400 dark:text-dark-500">Cloudflare Pages</p>
        </div>
        <button
          v-if="!sidebarCollapsed"
          type="button"
          class="flex-shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white hover:text-red-500 dark:hover:bg-dark-700 dark:hover:text-red-400"
          title="退出登录"
          aria-label="退出登录"
          @click="handleLogout"
        >
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" /></svg>
        </button>
      </div>
      <!-- [FIX-24] 网络延迟行（取代 FIX-22 存储卡，Ted 定版）：扁平行不套灰卡底，左信号格图标 +
           「网络延迟」，右胶囊（圆点 +「Nms」，样式学 Ted 直播源项目截图）。桌面与手机抽屉都显示；
           折叠态不显示（与被替换的存储卡旧口径一致）。测法/分档/节奏与概览 FIX-14 同口径，见 script。 -->
      <div
        v-if="!sidebarCollapsed"
        data-latency-row
        class="mt-3 flex items-center gap-2 px-1.5"
      >
        <component :is="SignalIcon" class="h-5 w-5 flex-shrink-0 text-gray-400 dark:text-dark-500" />
        <span class="text-sm text-gray-500 dark:text-dark-400">网络延迟</span>
        <span
          class="ml-auto inline-flex items-center gap-1.5 rounded-full bg-gray-100 py-1 pl-2.5 pr-3 text-xs font-medium tabular-nums text-gray-600 dark:bg-dark-800 dark:text-gray-300"
          :title="latencyTitle"
        >
          <span class="h-1.5 w-1.5 flex-shrink-0 rounded-full" :class="latencyDotClass"></span>
          <span data-latency-ms>{{ latencyCapsuleText }}</span>
        </span>
      </div>
    </div>

    <!-- [FIX-2] 按 Ted 明确要求，侧边栏底部整块（深色模式开关 + 收起按钮）已移除，桌面/移动端均不渲染，不留空白条。
         主题逻辑未动：admin_theme 读写仍在 app store，存量 dark 值照常生效，登录页仍有切换入口；
         sidebarCollapsed 未做持久化，每次加载默认展开，移除收起按钮不会把侧边栏锁在折叠态。 -->
  </aside>

  <!-- Mobile Overlay（上游原实现：移动端抽屉遮罩） -->
  <transition name="fade">
    <div
      v-if="mobileOpen"
      class="fixed inset-0 z-30 bg-black/50 lg:hidden"
      @click="closeMobile"
    ></div>
  </transition>
</template>

<script setup lang="ts">
// [home2026 适配] 模板、样式类、移动端抽屉/遮罩、折叠与滚动位置保存逻辑均源自
// Sub2API 上游 AppSidebar（响应式行为原样保留）；仅将菜单项换为 home2026 后台的
// 页面、品牌换为站点名，删除上游分组菜单/功能开关/计费模式等业务。
// [FIX-2] 按 Ted 验收意见删除「分类管理」「站点管理」菜单项，菜单由 12 项减为 10 项；
// 其余菜单文案 Ted 明确表示不用改回旧短名，保持现状；
// 侧边栏底部「深色模式」「收起」两项按 Ted 明确要求整块移除（详见模板内 [FIX-2] 注释）；
// 菜单行高/间距（style.css .sidebar-link 等）与上游逐字一致，未做改动。
// [FIX-3] 布局向 Ted 另一个项目（直播源管理系统）靠拢：菜单改为分组（核心/内容管理/站点设置/数据），
// 品牌副标题改为英文小字 ADMIN CONSOLE，底部新增管理员信息卡 + KV 状态行（见模板 [FIX-3] 注释）。
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAppStore } from '@/stores'
import { pageHref, currentSlug, LOGIN_PATH } from '@/pages'
import { useAuthStore } from '@/stores/auth'
import { useNavStore } from '@/stores/nav'
import { sanitizeUrl } from '@/utils/url'

// 图标：沿用上游侧边栏的 h() 渲染组件写法（Heroicons outline 路径）
function makeIcon(d: string) {
  return {
    render: () =>
      h('svg', { fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', 'stroke-width': '1.5' }, [
        h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d })
      ])
  }
}
const DashboardIcon = makeIcon('M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25a2.25 2.25 0 01-2.25-2.25v-2.25z')
const MegaphoneIcon = makeIcon('M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535m0 0A23.74 23.74 0 0018.795 3m.38 1.125a23.91 23.91 0 011.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 001.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 010 3.46')
const AdjustIcon = makeIcon('M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3-1.5m3 1.5a1.5 1.5 0 00-3-1.5m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3-1.5m3 1.5a1.5 1.5 0 00-3-1.5m-9.75 0h9.75')
const LinkIcon = makeIcon('M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244')
const ShareIcon = makeIcon('M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z')
const ChatIcon = makeIcon('M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z')
const MusicIcon = makeIcon('M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z')
const PhotoIcon = makeIcon('M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z')
const CogIcon = makeIcon('M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.28z')
const CodeIcon = makeIcon('M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5')
const ArchiveIcon = makeIcon('M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.124.504-1.124 1.125v1.5c0 .621.503 1.125 1.124 1.125z')
// [FIX-24] 底部延迟行图标：信号格（四根竖条递增），与本文件其他图标同款 h() 写法
// （makeIcon 的 stroke-linecap=round 让竖条两端呈圆头，与截图里的信号格观感一致）
const SignalIcon = makeIcon('M5 20v-4M10 20v-7.5M15 20V9.5M20 20V6')

// [MPA] 当前页 slug 在整页加载时即由 URL 定死，模块级算一次即可（不再有 SPA 的路由变化）
const activeSlug = currentSlug()
const appStore = useAppStore()
const authStore = useAuthStore()
const navStore = useNavStore()

const sidebarNavRef = ref<HTMLElement | null>(null)
const sidebarCollapsed = computed(() => appStore.sidebarCollapsed)
const mobileOpen = computed(() => appStore.mobileOpen)
const siteName = computed(() => appStore.siteName || '无名导航站')
const siteLogo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }))
// [FIX-1] 上游把前端挂在站点根目录，默认 Logo 写死 '/logo.svg'；本项目挂在 /admin/ 子路径下，
// 根路径的 /logo.svg 不存在 → 破图。改用 BASE_URL 拼默认 Logo（即 /admin/logo.svg，
// 来自 public/logo.svg），且图片加载失败时回退为站名首字色块，永不显示破图。
const logoError = ref(false)
const logoSrc = computed(() => siteLogo.value || `${import.meta.env.BASE_URL}logo.svg`)
const siteInitial = computed(() => (siteName.value || '无').charAt(0))
watch(logoSrc, () => { logoError.value = false })
const linksCount = computed(() => navStore.data?.links?.length || 0)
// [FIX-19] 社交菜单同款计数徽标：取整表 socials 数组长度（字段名与种子/整表结构一致），与 links 同口径
const socialsCount = computed(() => navStore.data?.socials?.length || 0)
function menuBadgeCount(slug: string): number {
  if (slug === 'links') return linksCount.value
  if (slug === 'socials') return socialsCount.value
  return 0
}
// [FIX-3] 底部信息卡：头像首字取登录用户名首字母（默认 admin → A）
const userInitial = computed(() => (authStore.username || 'A').charAt(0).toUpperCase())
// [FIX-24] 底部网络延迟：测法与概览页 FIX-14 完全同口径——测轻量 GET /ping 的往返耗时
// （浏览器到 Cloudflare 边缘节点），计时到响应 JSON 解析完；圆点分档 <180 绿 / 180–320 黄 /
// >320 红；挂载自动测、每 45 秒复测（隐藏跳过）、切回前台补测，节奏与概览一致。
// 说明：概览页的 ping 逻辑是 OverviewView 组件内实现、未抽成 src/utils 工具函数，本次改动
// 范围只限本文件，故在此按同口径实现一份（/ping?_t=、no-store、COLO_MAP 全表逐字同概览），
// 后续如再有第三处使用，应抽公共工具统一。胶囊只放「Nms」（学截图），机房信息进 title：
// 「86 ms（HKG · 香港）」，格式沿用概览 pingText + pingColoText 的拼法；首次未测出显示
// 灰点 +「--ms」占位（定宽胶囊不跳动），异常红点 +「--ms」、title「异常」。
const COLO_MAP: Record<string, string> = {
  TPE: '台北',
  KHH: '高雄',
  HKG: '香港',
  MFM: '澳门',
  NRT: '东京(成田)',
  HND: '东京(羽田)',
  KIX: '大阪',
  ICN: '首尔',
  SIN: '新加坡',
  BKK: '曼谷',
  KUL: '吉隆坡',
  SJC: '圣何塞(美西)',
  LAX: '洛杉矶(美西)',
  SFO: '旧金山',
  SEA: '西雅图',
  ORD: '芝加哥',
  DFW: '达拉斯',
  JFK: '纽约(美东)',
  IAD: '阿什本(美东)',
  FRA: '法兰克福(德国)',
  LHR: '伦敦(英国)',
  CDG: '巴黎(法国)',
  AMS: '阿姆斯特丹',
  SYD: '悉尼',
  MEL: '墨尔本',
  LOCAL: '本地开发节点',
  DEV: '本地环境'
}
const latencyMs = ref<number | null>(null)
const latencyError = ref(false)
const latencyColo = ref('')
const latencyCapsuleText = computed(() => (latencyMs.value === null ? '--ms' : `${latencyMs.value}ms`))
const latencyDotClass = computed(() =>
  latencyError.value
    ? 'bg-red-500'
    : latencyMs.value === null
      ? 'bg-gray-300 dark:bg-dark-600'
      : latencyMs.value < 180
        ? 'bg-emerald-500'
        : latencyMs.value <= 320
          ? 'bg-amber-500'
          : 'bg-red-500'
)
const latencyColoText = computed(() => {
  const code = latencyColo.value.toUpperCase().trim()
  if (!code) return ''
  const city = COLO_MAP[code]
  return city ? `${code} · ${city}` : code
})
const latencyTitle = computed(() => {
  if (latencyError.value) return '异常'
  if (latencyMs.value === null) return '未测'
  return latencyColoText.value ? `${latencyMs.value} ms（${latencyColoText.value}）` : `${latencyMs.value} ms`
})
async function measureLatency() {
  const t0 = performance.now()
  try {
    const res = await fetch(`/ping?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Pragma: 'no-cache' }
    })
    if (!res.ok) throw new Error(`ping http ${res.status}`)
    let data: any = {}
    try {
      data = await res.json()
    } catch {}
    latencyMs.value = Math.max(1, Math.round(performance.now() - t0))
    latencyColo.value = (data && data.colo) || ''
    latencyError.value = false
  } catch {
    latencyError.value = true
    latencyMs.value = null
  }
}
let latencyTimer: ReturnType<typeof setInterval> | null = null
function onLatencyVisibilityChange() {
  if (!document.hidden) measureLatency()
}

// [FIX-3] 分组菜单（参照 Ted 另一个项目的分组侧边栏）；菜单名/图标与 FIX-2 后一致，仅加分组
// [MPA] 菜单项改以 slug 标识（与 src/pages.ts 注册表一致），链接由 pageHref() 生成目录 URL，
// 点击即普通 <a> 整页跳转，不再有前端路由切换。
const navGroups = [
  {
    title: '核心',
    // [MPA-定稿] Ted 定版：首项由两字「概览」扩为六字「全站数据概览」，与他项对齐
    items: [{ slug: '', label: '全站数据概览', icon: DashboardIcon }]
  },
  {
    title: '内容管理',
    items: [
      { slug: 'links', label: '网站列表管理', icon: LinkIcon },
      { slug: 'socials', label: '标语社交图标', icon: ShareIcon },
      { slug: 'motto', label: '时钟个性寄语', icon: ChatIcon }
    ]
  },
  {
    title: '站点设置',
    items: [
      { slug: 'player', label: '背景音乐播放', icon: MusicIcon },
      { slug: 'wallpaper', label: '全站壁纸外观', icon: PhotoIcon },
      { slug: 'settings', label: '全站基础设置', icon: CogIcon }
    ]
  },
  {
    title: '数据',
    items: [{ slug: 'backup', label: '数据备份迁移', icon: ArchiveIcon }]
  }
]

function isActive(slug: string): boolean {
  return activeSlug === slug
}

// [MPA] 侧边栏滚动位置：SPA 时期存在内存 store 里即可，多页整页跳转后内存重置，
// 改存 sessionStorage（同标签页内跨页保持，关标签页即清），观感与 SPA 时期一致。
const SIDEBAR_SCROLL_KEY = 'wuming_sidebar_scroll'
function saveSidebarScroll(): void {
  if (sidebarNavRef.value) {
    try { sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(sidebarNavRef.value.scrollTop)) } catch { /* 忽略 */ }
    appStore.sidebarScrollTop = sidebarNavRef.value.scrollTop
  }
}
function restoreSidebarScroll(): void {
  if (!sidebarNavRef.value) return
  let top = appStore.sidebarScrollTop || 0
  try { top = Number(sessionStorage.getItem(SIDEBAR_SCROLL_KEY)) || top } catch { /* 忽略 */ }
  if (top) sidebarNavRef.value.scrollTop = top
}

function handleMenuItemClick(_slug: string): void {
  saveSidebarScroll()
  appStore.setMobileOpen(false)
}

function closeMobile(): void {
  appStore.setMobileOpen(false)
}

// [FIX-3] 底部信息卡的退出登录：与顶栏下拉里的退出逻辑一致（清 token → 回登录页）
// [MPA] 回登录页改为整页跳转
function handleLogout(): void {
  authStore.logout()
  appStore.setMobileOpen(false)
  location.href = LOGIN_PATH
}

onMounted(() => {
  restoreSidebarScroll()
  // [FIX-24] 延迟心跳：挂载测一次，之后每 45 秒一测（页面隐藏跳过本轮），切回可见补测
  measureLatency()
  latencyTimer = setInterval(() => {
    if (!document.hidden) measureLatency()
  }, 45000)
  document.addEventListener('visibilitychange', onLatencyVisibilityChange)
})

onBeforeUnmount(() => {
  saveSidebarScroll()
  if (latencyTimer) clearInterval(latencyTimer)
  document.removeEventListener('visibilitychange', onLatencyVisibilityChange)
})
</script>

<style scoped>
.sidebar-logo {
  flex: 0 0 2.25rem;
  min-width: 2.25rem;
}

.sidebar-header-collapsed {
  gap: 0;
  padding-left: 1.125rem;
  padding-right: 1.125rem;
}

.sidebar-brand {
  min-width: 0;
  flex: 1 1 auto;
  white-space: nowrap;
  transition:
    max-width 0.22s ease,
    opacity 0.14s ease,
    transform 0.14s ease;
  max-width: 12rem;
}

.sidebar-brand-collapsed {
  max-width: 0;
  overflow: hidden;
  opacity: 0;
  transform: translateX(-4px);
  pointer-events: none;
}

.sidebar-brand-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-link-collapsed {
  gap: 0;
  padding-left: 0.875rem;
  padding-right: 0.875rem;
}

.sidebar-section-title {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 1.25rem;
  overflow: hidden;
  white-space: nowrap;
}

.sidebar-section-title-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}

.sidebar-section-title::after {
  content: '';
  position: absolute;
  left: 0.75rem;
  right: 0.75rem;
  top: 50%;
  height: 1px;
  background: rgb(229 231 235);
  opacity: 0;
  transform: translateY(-50%);
  transition: opacity 0.18s ease;
}

.dark .sidebar-section-title::after {
  background: rgb(55 65 81);
}

.sidebar-section-title-text-collapsed {
  opacity: 0;
  transform: translateX(-4px);
}

.sidebar-section-title-collapsed::after {
  opacity: 1;
  transition-delay: 0.08s;
}

.sidebar-label {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition:
    max-width 0.2s ease,
    opacity 0.12s ease,
    transform 0.12s ease;
  max-width: 12rem;
}

.sidebar-label-flex {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.sidebar-label-collapsed {
  max-width: 0;
  opacity: 0;
  transform: translateX(-4px);
  pointer-events: none;
}

/* Custom SVG icon in sidebar: constrain size without overriding uploaded SVG colors */
.sidebar-svg-icon {
  color: currentColor;
}

.sidebar-svg-icon :deep(svg) {
  display: block;
  width: 1.25rem;
  height: 1.25rem;
}
</style>
