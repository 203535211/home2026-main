<template>
  <header class="glass sticky top-0 z-30 border-b border-gray-200/50 dark:border-dark-700/50">
    <div class="flex h-16 items-center justify-between gap-2 px-2 sm:px-4 md:px-6">
      <!-- Left: Mobile Menu Toggle + Page Title（上游原结构：移动端汉堡按钮 lg 以下显示） -->
      <div class="flex shrink-0 items-center gap-2 sm:gap-4">
        <button
          @click="toggleMobileSidebar"
          class="btn-ghost btn-icon lg:hidden"
          aria-label="菜单"
        >
          <Icon name="menu" size="md" />
        </button>

        <!-- [FIX-3] 参照图顶栏：页面标题在手机端也显示（描述仍仅桌面端） -->
        <div class="min-w-0">
          <h1 class="truncate text-base font-semibold text-gray-900 dark:text-white sm:text-lg">
            {{ pageTitle }}
          </h1>
          <p v-if="pageDescription" class="hidden text-xs text-gray-500 dark:text-dark-400 lg:block">
            {{ pageDescription }}
          </p>
        </div>
      </div>

      <!-- Right: KV 状态 + 用户下拉（上游原下拉结构，业务部件已换为 home2026 的 KV 状态） -->
      <div class="flex min-w-0 items-center gap-1 sm:gap-3">
        <!-- [FIX-4] 参照 Ted 直播源项目顶栏：分段胶囊 [D1 | KV] 切换主存 + 状态胶囊（绿点 + 已连接 X）。
             顶栏不再显示「双写 · X 主」长文案，双写细节收进点击状态胶囊打开的诊断（探测）弹窗。
             分段胶囊仅新后端（返回 storageMode）时出现；未绑定的那侧置灰不可点并有 title 说明。
             旧后端（无 storageMode 字段）自动降级：只剩状态胶囊，文案回退原有 KV 口径。 -->
        <div v-if="showSegmented" class="flex flex-shrink-0 items-center rounded-full border border-gray-200 bg-gray-100/80 p-0.5 dark:border-dark-700 dark:bg-dark-800" role="group" aria-label="主存储切换">
          <button
            v-for="seg in storeSegments"
            :key="seg.key"
            :disabled="!seg.available || navStore.switchingPrimary || currentPrimary === seg.key"
            :title="seg.title"
            @click="onSwitchPrimary(seg.key)"
            class="rounded-full px-2.5 py-1 text-xs font-semibold transition-colors sm:px-3"
            :class="currentPrimary === seg.key
              ? seg.activeClass
              : (seg.available
                ? 'text-gray-500 hover:text-gray-800 dark:text-dark-400 dark:hover:text-gray-100'
                : 'cursor-not-allowed text-gray-300 dark:text-dark-600')"
          >
            {{ seg.label }}<span v-if="navStore.switchingPrimary && pendingTarget === seg.key" class="ml-0.5 animate-pulse">…</span>
          </button>
        </div>
        <!-- 状态胶囊：只报当前主存的连接状态，点击打开存储诊断（探测）弹窗 -->
        <button
          @click="uiStore.kvDiagOpen = true"
          class="flex flex-shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
          :class="capsuleClass"
          title="存储连接状态，点击查看诊断（探测）"
        >
          <span class="h-2 w-2 rounded-full" :class="capsuleDotClass"></span>
          <span>{{ capsuleText }}</span>
        </button>

        <!-- [FIX-21] 桌面端主题切换按钮（Ted 要求）：位于存储胶囊之后，太阳/月亮图标，
             点击接 app store 现有 toggleTheme（admin_theme 持久化，整页跳转后保持）。
             仅桌面端显示：顶栏响应式口径以 lg 为桌面断点（汉堡按钮 lg:hidden、标题描述
             hidden lg:block），故此处 hidden lg:block，手机端不显示。
             注：与 FIX-2 删除的侧边栏底部深色开关无关，不恢复侧边栏任何东西。 -->
        <button
          type="button"
          @click="appStore.toggleTheme()"
          class="btn-ghost btn-icon hidden flex-shrink-0 lg:block"
          :title="isDark ? '切换浅色模式' : '切换深色模式'"
          :aria-label="isDark ? '切换浅色模式' : '切换深色模式'"
        >
          <Icon :name="isDark ? 'sun' : 'moon'" size="md" />
        </button>

        <div class="relative" ref="dropdownRef">
          <button
            @click="toggleDropdown"
            class="flex items-center gap-2 rounded-xl p-1.5 transition-colors hover:bg-gray-100 dark:hover:bg-dark-800"
            aria-label="用户菜单"
          >
            <div class="flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 text-sm font-medium text-white shadow-sm">
              <span>{{ userInitials }}</span>
            </div>
            <span class="hidden text-sm font-medium text-gray-700 dark:text-gray-200 sm:block">{{ username }}</span>
            <Icon name="chevronDown" size="sm" class="hidden text-gray-400 sm:block" />
          </button>

          <transition name="dropdown">
            <div
              v-if="dropdownOpen"
              class="absolute right-0 z-50 mt-2 w-56 origin-top-right rounded-xl border border-gray-200 bg-white py-1 shadow-lg dark:border-dark-700 dark:bg-dark-800"
            >
              <div class="border-b border-gray-100 px-4 py-3 dark:border-dark-700">
                <p class="text-sm font-medium text-gray-900 dark:text-white">{{ username }}</p>
                <p class="text-xs text-gray-500 dark:text-dark-400">管理员</p>
              </div>
              <div class="py-1">
                <button @click="openKvDiag" class="dropdown-item w-full">
                  <Icon name="server" size="sm" />
                  存储诊断
                </button>
                <button @click="goHome" class="dropdown-item w-full">
                  <Icon name="home" size="sm" />
                  前台首页
                </button>
              </div>
              <div class="border-t border-gray-100 py-1 dark:border-dark-700">
                <button
                  @click="handleLogout"
                  class="dropdown-item w-full text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
                >
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" /></svg>
                  退出登录
                </button>
              </div>
            </div>
          </transition>
        </div>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
// [home2026 适配] 模板与响应式结构（移动端菜单按钮、sticky glass 顶栏、用户下拉）
// 源自 Sub2API 上游 AppHeader；删除公告铃铛/语言切换/订阅进度/余额等上游业务部件，
// 右侧改为 home2026 的 KV 状态徽标与诊断入口（旧后台同款信息）。
// [FIX-3] 观感向 Ted 另一个项目靠拢：标题手机端也显示；KV 状态改胶囊样式（状态源不变）。
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useAppStore, useAuthStore } from '@/stores'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { currentPage, LOGIN_PATH } from '@/pages'
import Icon from '@/components/icons/Icon.vue'

const appStore = useAppStore()
const authStore = useAuthStore()
const navStore = useNavStore()
const uiStore = useUiStore()

const dropdownOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)

// [MPA] 页标题改由页面注册表按 URL 决定（原 route.meta.title），整页内恒定
const pageTitle = computed(() => currentPage().title || '全站数据概览')
const pageDescription = computed(() => '')
const username = computed(() => authStore.username || 'admin')
// [FIX-21] 主题态读 app store（与登录页切换入口同源）；浅色显月亮（点击去深色）、深色显太阳（点击回浅色）
const isDark = computed(() => appStore.theme === 'dark')
const userInitials = computed(() => username.value.slice(0, 1).toUpperCase())
const kvBound = computed(() => navStore.kvBound || authStore.kvBound)

// [FIX-4] 顶栏存储区：分段胶囊 [D1 | KV]（当前主存高亮）+ 状态胶囊（绿点 + 已连接 X）。
// 双写细节不在顶栏展示，收进 KvDiagModal 的双写一节。
// 降级：storageMode 缺失（旧后端）时不显示分段胶囊，状态胶囊回退原有 KV 文案。
const storageAvailable = computed(
  () => kvBound.value || navStore.storageMode === 'd1' || navStore.storageMode === 'dual'
)
const showSegmented = computed(() => !!navStore.storageMode)
const currentPrimary = computed(
  () => navStore.primary || navStore.primaryDriver || (navStore.storageMode === 'd1' ? 'd1' : 'kv')
)
const availableStores = computed<string[]>(() => {
  if (navStore.availableStores.length) return navStore.availableStores
  // 旧后端未提供 availableStores 时按 storageMode 推导
  if (navStore.storageMode === 'dual') return ['kv', 'd1']
  if (navStore.storageMode === 'd1') return ['d1']
  if (navStore.storageMode === 'kv') return ['kv']
  return []
})
const storeSegments = computed(() =>
  (['d1', 'kv'] as const).map((key) => {
    const available = availableStores.value.includes(key)
    return {
      key,
      label: key === 'd1' ? 'D1' : 'KV',
      available,
      // [FIX-4 配色] Ted 定：左段 D1 激活 = 绿色高亮，右段 KV 激活 = 蓝色高亮（与直播源项目一致）
      activeClass: key === 'd1'
        ? 'bg-emerald-500 text-white shadow-sm hover:bg-emerald-500 dark:bg-emerald-500 dark:text-white'
        : 'bg-blue-500 text-white shadow-sm hover:bg-blue-500 dark:bg-blue-500 dark:text-white',
      title: !available
        ? `${key === 'd1' ? 'D1' : 'KV'} 未绑定，无法设为主存储`
        : currentPrimary.value === key
          ? `当前主存储：${key === 'd1' ? 'D1' : 'KV'}`
          : `切换为 ${key === 'd1' ? 'D1' : 'KV'} 主存储（双写保持开启）`
    }
  })
)
// [FIX-4 配色] 状态胶囊跟随当前主存：已连接 D1 = 绿点/绿色系，已连接 KV = 蓝点/蓝色系；无可用存储 = 琥珀（本地模式）
const capsuleClass = computed(() => {
  if (!storageAvailable.value) {
    return 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20'
  }
  return currentPrimary.value === 'd1'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20'
    : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20'
})
const capsuleDotClass = computed(() => {
  if (!storageAvailable.value) return 'bg-amber-500'
  return currentPrimary.value === 'd1' ? 'bg-emerald-500' : 'bg-blue-500'
})
const capsuleText = computed(() => {
  if (!storageAvailable.value) return '本地模式'
  return currentPrimary.value === 'd1' ? '已连接 D1' : '已连接 KV'
})
const pendingTarget = ref('')
async function onSwitchPrimary(target: string): Promise<void> {
  if (target === currentPrimary.value) return
  pendingTarget.value = target
  try {
    await navStore.setPrimary(target)
  } finally {
    pendingTarget.value = ''
  }
}

function toggleMobileSidebar(): void {
  appStore.toggleMobileSidebar()
}

function toggleDropdown(): void {
  dropdownOpen.value = !dropdownOpen.value
}

function openKvDiag(): void {
  dropdownOpen.value = false
  uiStore.kvDiagOpen = true
}

function goHome(): void {
  dropdownOpen.value = false
  window.open('/', '_blank')
}

function handleLogout(): void {
  dropdownOpen.value = false
  authStore.logout()
  location.href = LOGIN_PATH // [MPA] 整页跳登录页
}

function handleClickOutside(event: MouseEvent): void {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    dropdownOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', handleClickOutside))
</script>

<style scoped>
.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.2s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-4px);
}
</style>
