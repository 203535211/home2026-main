<template>
  <!-- [MPA] 每页根组件：替代原 App.vue 的 RouterView —— 当前页视图由入口直接传入，
       外层套 AppLayout（侧边栏/顶栏/KV 诊断弹窗），Toast 保留（全页共用 ui store）。
       原 App.vue 里的 NavigationProgress 是路由进度条，多页整页跳转由浏览器自身
       呈现加载状态，且 SPA 时期也从未被触发（无调用方），故不迁移。 -->
  <AppLayout>
    <component :is="view" />
  </AppLayout>
  <Toast />
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import AppLayout from './AppLayout.vue'
import Toast from '@/components/common/Toast.vue'

defineProps<{ view: Component }>()
</script>
