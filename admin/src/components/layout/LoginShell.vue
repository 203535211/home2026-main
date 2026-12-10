<template>
  <!-- [MPA] 登录页根组件：LoginView 自带 AuthLayout 版式，这里只负责挂载视图与 Toast。 -->
  <component :is="view" />
  <Toast />
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import Toast from '@/components/common/Toast.vue'

defineProps<{ view: Component }>()
</script>
