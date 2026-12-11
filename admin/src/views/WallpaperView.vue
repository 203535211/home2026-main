<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">壁纸设置</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">选择首页壁纸来源，自定义类型可填写外链地址。</p>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <button
          v-for="(wp, key) in WP_TYPES"
          :key="key"
          type="button"
          class="text-left rounded-2xl border p-4 transition"
          :class="form.type === key
            ? 'border-indigo-500 ring-2 ring-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/10'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'"
          @click="selectType(key)"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-medium">{{ wp.text }}</span>
            <span v-if="form.type === key" class="shrink-0 rounded-full bg-indigo-600 text-white text-xs px-2 py-0.5">已选</span>
          </div>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{{ wp.desc }}</p>
        </button>
      </div>

      <div v-if="form.type === 'custom'" class="mt-4">
        <label class="block text-sm font-medium mb-1.5">自定义壁纸 URL</label>
        <input v-model="form.customUrl" type="text" placeholder="https://example.com/wallpaper.jpg" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
      </div>

      <div v-if="previewUrl" class="mt-4">
        <p class="text-sm font-medium mb-1.5">预览</p>
        <img :src="previewUrl" alt="壁纸预览" class="w-full max-h-80 object-cover rounded-2xl border border-slate-200 dark:border-slate-800" />
      </div>

      <div class="mt-5 flex justify-end">
        <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" :disabled="store.saving" @click="onSubmit">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useNavFormSync } from '@/composables/useNavFormSync'
import { WP_TYPES } from '@/constants/presets'
import { sanitizeUrl } from '@/utils/url'

const clone = (o) => JSON.parse(JSON.stringify(o))

const store = useNavStore()

function readForm() {
  const wp = clone(store.data.wallpaper || { type: 'default', customUrl: '' })
  if (!wp.type) wp.type = 'default'
  if (wp.customUrl === undefined) wp.customUrl = ''
  return wp
}

const form = ref(readForm())
const { markClean } = useNavFormSync(form, readForm)

// [FIX-12] 内置默认壁纸预览改随机：与前台 hook-menu.js 同规则——桌面（视口 >768px）
// 从 /images/background{1..11}.webp 随机，移动（≤768px）从 /images/mobile/background{1..73}.webp 随机。
// 进入页面先抽一次，每次（重新）点选「默认随机壁纸」卡片再抽一次，不再写死第 1 张。
function rollDefaultPreview(): string {
  const isMobileWp = window.matchMedia('(max-width: 768px)').matches
  const idx = Math.floor(Math.random() * (isMobileWp ? 73 : 11)) + 1
  return isMobileWp ? `/images/mobile/background${idx}.webp` : `/images/background${idx}.webp`
}
const defaultPreview = ref(rollDefaultPreview())

function selectType(key: string) {
  form.value.type = key
  if (key === 'default') defaultPreview.value = rollDefaultPreview()
}

const previewUrl = computed(() => {
  if (form.value.type === 'custom') return sanitizeUrl(form.value.customUrl || '', { allowRelative: true })
  if (form.value.type === 'default') return defaultPreview.value
  return WP_TYPES[form.value.type]?.preview || ''
})

async function onSubmit() {
  const payload = clone(form.value)
  const ok = await store.saveWith((data) => {
    data.wallpaper = payload
  }, '保存成功')
  if (ok) markClean()
}
</script>
