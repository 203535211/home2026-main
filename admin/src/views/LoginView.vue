<template>
  <AuthLayout>
    <div class="space-y-6">
      <!-- Title（版式源自 Sub2API 上游 LoginView；[FIX-26] B 款分栏下改为左对齐、25px） -->
      <div class="text-left">
        <h2 class="text-[25px] font-bold text-gray-900 dark:text-white">欢迎回来</h2>
        <p class="mt-2 text-sm text-gray-500 dark:text-dark-400">使用管理员密码登录</p>
      </div>

      <!-- Login Form -->
      <form @submit.prevent="onSubmit" class="space-y-5">
        <div>
          <label for="username" class="input-label">账号</label>
          <div class="relative">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <Icon name="user" size="md" class="text-gray-400 dark:text-dark-500" />
            </div>
            <input
              id="username"
              v-model="username"
              type="text"
              autocomplete="username"
              :disabled="busy"
              class="input h-[51px] pl-11 text-[15px]"
              placeholder="admin"
            />
          </div>
        </div>

        <div>
          <label for="password" class="input-label">密码</label>
          <div class="relative">
            <div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
              <Icon name="lock" size="md" class="text-gray-400 dark:text-dark-500" />
            </div>
            <input
              id="password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              required
              autofocus
              autocomplete="current-password"
              :disabled="busy"
              class="input h-[51px] pl-11 pr-11 text-[15px]"
              :class="{ 'input-error': err }"
              placeholder="请输入管理员密码"
              @input="err = ''"
            />
            <button
              type="button"
              @click="showPassword = !showPassword"
              :disabled="busy"
              class="absolute inset-y-0 right-0 flex items-center pr-3.5 text-gray-400 transition-colors hover:text-gray-600 dark:hover:text-dark-300"
            >
              <Icon v-if="showPassword" name="eyeOff" size="md" />
              <Icon v-else name="eye" size="md" />
            </button>
          </div>
        </div>

        <!-- [FIX-26] 文案按 Ted 要求改为「记住本次会话」；仅改文字，勾选行为与
             token 存储逻辑（FIX-7/8 的 localStorage 口径）一律未动。 -->
        <label class="flex cursor-pointer items-center gap-2 text-sm text-gray-500 dark:text-dark-400">
          <input v-model="remember" type="checkbox" class="h-4 w-4 rounded accent-emerald-600" />
          记住本次会话
        </label>

        <!-- [FIX-28] 原表单内红字错误行已按 Ted 要求删除：登录失败改走 ui.toast 气泡
             （与「登录成功」同款，见 script 的 onSubmit 失败分支）。err 状态保留，
             仅用于密码框红色边框（input-error），再次输入时清除。 -->

        <button type="submit" :disabled="busy" class="btn btn-primary login-submit w-full">
          {{ busy ? '登录中…' : '登录' }}
        </button>

        <!-- [FIX-27 修正版] 原文字版「切换深色/切换浅色」链接已按 Ted 要求删除，改为
             太阳/月亮图标按钮，放在 AuthLayout 表单面板右上角（与顶栏 FIX-21 同款，
             共用 appStore.toggleTheme）。主题机制本身不动（admin_theme 存储、FIX-12
             迁移标记都保留）。ui 在本文件仍用于登录成功 toast。 -->
      </form>
    </div>
  </AuthLayout>
</template>

<script setup lang="ts">
// 版式：Sub2API 上游 LoginView + AuthLayout 原布局；
// 逻辑：home2026 单密码模型（POST /api/auth 只验 password，见 PLAN 1.3）。
import { ref } from 'vue'
import AuthLayout from '@/components/layout/AuthLayout.vue'
import Icon from '@/components/icons/Icon.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { redirectTarget } from '@/lib/guard'

const auth = useAuthStore()
const ui = useUiStore()
const username = ref(auth.username || 'admin')
const password = ref('')
// [FIX-27 追加] 「记住本次会话」默认打勾（Ted 定）：初始值改无条件 true，
// 不再按 localStorage 有无 token 决定；login 调用与 token 存储逻辑未动。
const remember = ref(true)
const showPassword = ref(false)
const busy = ref(false)
const err = ref('')

async function onSubmit() {
  busy.value = true
  err.value = ''
  const r: any = await auth.login(username.value.trim() || 'admin', password.value, remember.value)
  busy.value = false
  if (r.ok) {
    ui.toast('登录成功', 'success')
    // [MPA] 整页回跳守卫带来的 redirect 目标（无则回概览），目标页入口会重新过守卫
    location.replace(redirectTarget())
  } else {
    // [FIX-28] 失败提示改气泡（Ted 定）：文案走 ui.toast error（既有规格 3 秒），
    // 锁定 429 文案同样经 r.msg 走这条路径；err 仅保留作密码框红色边框状态，
    // 表单内不再渲染红字行。再次提交时上方已 err='' 清除，输入时 @input 亦清除。
    err.value = r.msg
    ui.toast(r.msg, 'error')
  }
}
</script>

<style scoped>
/* [FIX-26] B 款登录按钮：52px 高、emerald 渐变、字距拉开（仅登录页，不动全局 .btn-primary） */
.login-submit {
  height: 52px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 4px;
  background-image: linear-gradient(90deg, #059669, #10b981);
  box-shadow: 0 10px 22px -8px rgba(5, 150, 105, 0.5);
}
.login-submit:hover {
  background-image: linear-gradient(90deg, #047857, #059669);
}
</style>
