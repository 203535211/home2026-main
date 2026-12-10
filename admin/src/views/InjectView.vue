<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">自定义 CSS</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-3">内容将原样注入页面，不做任何转义或清洗。</p>
      <textarea v-model="form.customCss" rows="12" spellcheck="false" placeholder="/* 在此填写自定义 CSS */" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"></textarea>
      <p class="mt-1.5 text-xs text-slate-400 text-right">{{ form.customCss.length }} 字符</p>
    </div>

    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">自定义 JS</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-3">内容将原样注入页面，不做任何转义或清洗。</p>
      <textarea v-model="form.customJs" rows="12" spellcheck="false" placeholder="// 在此填写自定义 JS" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"></textarea>
      <p class="mt-1.5 text-xs text-slate-400 text-right">{{ form.customJs.length }} 字符</p>

      <div class="mt-4 flex justify-end">
        <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" :disabled="store.saving" @click="onSubmit">保存</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useNavStore } from '@/stores/nav'

const store = useNavStore()

const form = ref({
  customCss: (store.data.customCss || '') as string,
  customJs: (store.data.customJs || '') as string,
})

watch(() => store.remoteVersion, () => {
  form.value = {
    customCss: (store.data.customCss || '') as string,
    customJs: (store.data.customJs || '') as string,
  }
})

async function onSubmit() {
  store.data.customCss = form.value.customCss
  store.data.customJs = form.value.customJs
  await store.saveAll('保存成功')
}
</script>
