<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-4">基础设置</h2>

      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium mb-1.5">网站标题</label>
          <input v-model="form.webTitle" type="text" placeholder="网站标题" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>

        <div>
          <label class="block text-sm font-medium mb-1.5">站点副标题</label>
          <input v-model="form.siteSubtitle" type="text" placeholder="站点副标题" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>

        <div>
          <label class="block text-sm font-medium mb-1.5">Favicon</label>
          <div class="flex items-start gap-3">
            <img :src="faviconPreview" alt="Favicon 预览" class="w-10 h-10 shrink-0 rounded-xl border border-slate-200 dark:border-slate-800 object-contain bg-white" />
            <div class="flex-1 space-y-2">
              <input v-model="form.favicon" type="text" placeholder="留空则使用默认图标" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
              <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="form.favicon = ''">恢复默认</button>
            </div>
          </div>
        </div>

        <label class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 cursor-pointer">
          <span>
            <span class="block text-sm font-medium">加载屏</span>
            <span class="block text-xs text-slate-500 dark:text-slate-400">开启后访问首页时显示加载屏</span>
          </span>
          <input v-model="form.enableLoadingScreen" type="checkbox" class="h-5 w-5 shrink-0 accent-indigo-600" />
        </label>
      </div>
    </div>

    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-4">页脚</h2>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-sm font-medium mb-1.5">起始年份</label>
          <input v-model="form.footer.startYear" type="text" placeholder="如 2012" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1.5">作者</label>
          <input v-model="form.footer.author" type="text" placeholder="页脚作者" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-sm font-medium mb-1.5">链接</label>
          <input v-model="form.footer.url" type="text" placeholder="https://..." class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
      </div>

      <!-- [FIX-5] 页脚实时预览：新后台此前缺失，按原版旧后台样式补回（slate-900 深色条 + [页脚预览] 标签，随表单实时变化，纯展示无逻辑） -->
      <div class="mt-4 px-3.5 py-2.5 rounded-xl bg-slate-900 text-white text-xs text-center font-sans shadow-inner border border-white/10">
        <span class="text-white/50 text-[10px] mr-2">[页脚预览]</span>
        <span class="text-white/95 font-medium">© {{ form.footer.startYear || '2012' }} - {{ currentYear }} Powered by {{ form.footer.author }}</span>
      </div>

      <div class="mt-5 flex justify-end">
        <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" :disabled="store.saving" @click="onSubmit">保存</button>
      </div>
    </div>

    <!-- [MPA-定稿] Ted 定版：顶部动态广播、全局代码注入不再单独成页，作为本页的两个小节。
         两节直接内嵌原 AnnouncementView / InjectView（字段、校验、保存逻辑与提示均与
         原独立页完全一致，各节保留自己的保存按钮与整表 saveAll 语义），本页只做纵向组合。 -->
    <div id="section-announcement">
      <AnnouncementView />
    </div>
    <div id="section-inject">
      <InjectView />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useNavFormSync } from '@/composables/useNavFormSync'
import { DEFAULT_DATA, DEFAULT_FAVICON } from '@/constants/presets'
import { sanitizeUrl } from '@/utils/url'
import AnnouncementView from './AnnouncementView.vue'
import InjectView from './InjectView.vue'

const clone = (o) => JSON.parse(JSON.stringify(o))

const store = useNavStore()

function readForm() {
  const data = store.data || {}
  const settings = data.settings || {}
  return {
    webTitle: data.webTitle || settings.siteTitle || '',
    siteSubtitle: settings.siteSubtitle || '',
    favicon: data.favicon || settings.favicon || '',
    enableLoadingScreen: data.enableLoadingScreen ?? settings.enableLoadingScreen ?? true,
    footer: clone(data.footer || settings.footer || DEFAULT_DATA.footer),
  }
}

const form = ref(readForm())
const { markClean } = useNavFormSync(form, readForm)

const faviconPreview = computed(() => sanitizeUrl(form.value.favicon || '', { allowRelative: true, allowDataUrl: true }) || DEFAULT_FAVICON)

// [FIX-5] 页脚预览用：当前年份（与原版旧后台 updateFooterPreview 的拼接规则一致）
const currentYear = new Date().getFullYear()

async function onSubmit() {
  const finalFavicon = form.value.favicon || DEFAULT_FAVICON
  const footer = clone(form.value.footer)
  const snapshot = clone(form.value)

  const ok = await store.saveWith((data) => {
    data.webTitle = snapshot.webTitle
    data.favicon = finalFavicon
    data.enableLoadingScreen = snapshot.enableLoadingScreen
    data.footer = clone(footer)
    data.settings = {
      ...(data.settings || {}),
      siteTitle: snapshot.webTitle,
      siteSubtitle: snapshot.siteSubtitle,
      favicon: finalFavicon,
      enableLoadingScreen: snapshot.enableLoadingScreen,
      footer: clone(footer),
    }
  }, '保存成功')
  if (ok) markClean()
}
</script>
