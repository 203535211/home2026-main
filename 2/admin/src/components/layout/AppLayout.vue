<template>
  <!-- [FIX-3] 页面背景改走 body 的浅灰蓝点阵（见 style.css 末尾 [FIX-3] 段），
       故根节点不再自带 bg-gray-50，上游的 mesh 光晕层一并去掉，观感与参照项目统一。 -->
  <div class="min-h-screen">
    <!-- Sidebar -->
    <AppSidebar />

    <!-- Main Content Area -->
    <div
      class="relative min-h-screen transition-all duration-300"
      :class="[sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-64']"
    >
      <!-- Header -->
      <AppHeader />

      <!-- Main Content -->
      <main class="p-4 md:p-6 lg:p-8">
        <p v-if="!navStore.displayReady" class="text-sm text-gray-400">正在加载配置…</p>
        <slot v-else />
      </main>
    </div>
    <KvDiagModal />
  </div>
</template>

<script setup lang="ts">
// Sub2API 上游 AppLayout 原结构；[home2026 适配] 删除 onboarding 导览相关代码。
// [FIX-1] 上游 AppLayout 是“每页自带布局”的插槽壳（各业务页 <AppLayout><slot/></AppLayout> 包裹），
// 而本项目把 AppLayout 用作路由父组件（children 嵌套路由），插槽永远收不到内容 → 所有内页空白。
// 故内容区由 <slot/> 改为 <RouterView/>（本文件为 home2026 适配副本，上游原文件未动）。
// [MPA] SPA → 多页改造：内容区改回上游原生的 <slot/> 形态 —— 每页入口经 PageShell 把本页视图
// 作为插槽传入，不再有 vue-router；加载门由 navStore.loading 改为 displayReady（缓存先行：
// 有本地整表缓存时立即渲染、后台再向服务器校准，无缓存时维持原「正在加载配置…」等待态）。
import { computed, onMounted } from 'vue'
import { useAppStore } from '@/stores'
import { useNavStore } from '@/stores/nav'
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'
import KvDiagModal from '@/components/KvDiagModal.vue'

const appStore = useAppStore()
const navStore = useNavStore()
const sidebarCollapsed = computed(() => appStore.sidebarCollapsed)

onMounted(() => {
  if (!navStore.loaded) navStore.load()
})
</script>
