<script setup lang="ts">
import { ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { useNavFormSync } from '@/composables/useNavFormSync'
import { sanitizeUrl } from '@/utils/url'

const store = useNavStore()
const ui = useUiStore()

const clone = (o) => JSON.parse(JSON.stringify(o))

const readForm = () => clone(store.data.announcement || { enabled: true, text: '', link: '' })
const form = ref(readForm())
const { markClean } = useNavFormSync(form, readForm)

async function onSubmit() {
  if (form.value.enabled && !form.value.text.trim()) {
    ui.toast('公告已启用时，公告内容不能为空', 'error')
    return
  }
  const payload = clone(form.value)
  const ok = await store.saveWith((data) => {
    data.announcement = payload
  }, '保存成功')
  if (ok) markClean()
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold text-slate-900 dark:text-slate-100">站点公告</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">设置首页顶部展示的公告条，可附带一个跳转链接。</p>

      <form class="mt-5 space-y-4" @submit.prevent="onSubmit">
        <label class="flex items-center justify-between gap-3">
          <span class="text-sm text-slate-700 dark:text-slate-300">启用公告</span>
          <input v-model="form.enabled" type="checkbox" class="h-5 w-5 accent-indigo-600" />
        </label>

        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">公告内容</label>
          <textarea
            v-model="form.text"
            rows="3"
            placeholder="请输入公告内容"
            class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          ></textarea>
        </div>

        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">跳转链接（可选）</label>
          <input
            v-model="form.link"
            type="text"
            placeholder="例如 /Apple-ID/ 或 https://example.com"
            class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
          />
        </div>

        <div class="flex justify-end">
          <button type="submit" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm">保存公告</button>
        </div>
      </form>
    </div>

    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h3 class="text-sm font-medium text-slate-700 dark:text-slate-300">实时预览</h3>
      <div class="mt-3">
        <!-- [FIX-10] 预览按前台真实公告条 1:1 复刻（证据：前台 public/js/hook/hook-announce.js
             的 renderMobileAnnouncement —— 深色毛玻璃细条 rgba(10,15,30,0.32) + blur、
             「公告」徽标、白色文字、虚线下划线「查看详情 →」、右侧 ×）。
             旧后台预览（浅靛蓝底，repo admin/index.html 公告页 Live Preview）与前台实际渲染
             不一致，按「预览须像首页」以前台为准；原 bg-indigo-600 纯靛蓝底两边都不是，去除。
             外层深色衬底模拟首页壁纸背景，让半透明毛玻璃条的底色看得出。 -->
        <div v-if="form.enabled && form.text" class="overflow-hidden rounded-xl bg-slate-900">
          <div
            class="flex h-8 items-center px-3"
            style="background: rgba(10, 15, 30, 0.32); backdrop-filter: blur(18px) saturate(180%); -webkit-backdrop-filter: blur(18px) saturate(180%); border-bottom: 1px solid rgba(255, 255, 255, 0.12); color: #f8fafc; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12)"
          >
            <div class="mx-auto flex h-full w-full max-w-[1100px] items-center justify-between gap-2">
              <div class="flex min-w-0 flex-1 items-center gap-[7px] overflow-hidden whitespace-nowrap">
                <span
                  class="inline-flex flex-shrink-0 items-center rounded-[4px] px-[5px] py-[1px] text-[10.5px] font-semibold leading-[1.2]"
                  style="background: rgba(99, 102, 241, 0.28); border: 1px solid rgba(165, 180, 252, 0.25); color: #c7d2fe"
                >公告</span>
                <span
                  class="min-w-0 flex-1 truncate text-[11.5px] font-medium leading-none"
                  style="color: rgba(255, 255, 255, 0.95); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45)"
                >{{ form.text }}</span>
                <a
                  v-if="sanitizeUrl(form.link, { allowRelative: true, allowMailto: true })"
                  :href="sanitizeUrl(form.link, { allowRelative: true, allowMailto: true })"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="flex-shrink-0 whitespace-nowrap text-[11px] font-semibold"
                  style="color: #a5b4fc; border-bottom: 1px dashed rgba(165, 180, 252, 0.6); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45)"
                >查看详情 &rarr;</a>
              </div>
              <span aria-hidden="true" class="flex-shrink-0 px-1 text-[16px] leading-none" style="color: rgba(255, 255, 255, 0.6)">&times;</span>
            </div>
          </div>
        </div>
        <p v-else class="rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-center text-sm text-slate-500 dark:text-slate-400">
          {{ form.enabled ? '暂无公告内容，填写后将在此预览' : '公告已关闭，首页不会展示公告条' }}
        </p>
      </div>
    </div>
  </div>
</template>
