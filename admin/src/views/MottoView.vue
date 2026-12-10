<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { MOTTO_PRESETS, MOTTO_QUOTES_POOL } from '@/constants/presets'

const store = useNavStore()
const ui = useUiStore()

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))

const form = ref(clone(store.data.motto || { hello: '', text: '', siteTitle: '' }))

watch(() => store.remoteVersion, () => {
  form.value = clone(store.data.motto || { hello: '', text: '', siteTitle: '' })
})

// [FIX-6] 1:1 预览恢复原版：域名拆分逻辑与旧后台 admin-main.js updateMottoPreview 一致
// （去协议前缀、按 '.' 拆分：首段大标 + 其余为后缀；空值回退原版默认文案）
const siteParts = computed(() => {
  const raw = (form.value.siteTitle || '').trim() || '52wa.top'
  const parts = raw.replace(/^https?:\/\//, '').split('.')
  return { main: parts[0] || raw, sub: parts.length > 1 ? '.' + parts.slice(1).join('.') : '' }
})
const helloDisplay = computed(() => (form.value.hello || '').trim() || 'Hello World !')
const textDisplay = computed(() => (form.value.text || '').trim() || '一个建立于 21 世纪的小站，存活于互联网的边缘')

// [FIX-6] 实时走字时钟：与原版 updateLiveClock 一致（toLocaleTimeString zh-CN 24 小时制，每秒刷新）
const clockText = ref('')
let clockTimer: ReturnType<typeof setInterval> | undefined
function tickClock() {
  clockText.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
}
onMounted(() => {
  tickClock()
  clockTimer = setInterval(tickClock, 1000)
})
onUnmounted(() => {
  if (clockTimer) clearInterval(clockTimer)
})

const presetEntries = computed(() => Object.entries(MOTTO_PRESETS))
const presetLabels: Record<string, string> = { default: '默认模板', stars: '星辰模板' }

function randomQuote() {
  const pool = MOTTO_QUOTES_POOL.filter((q) => q.hello !== form.value.hello)
  const source = pool.length ? pool : MOTTO_QUOTES_POOL
  if (!source.length) {
    ui.toast('语录池为空，无法随机', 'error')
    return
  }
  const picked = source[Math.floor(Math.random() * source.length)]
  form.value.hello = picked.hello
  form.value.text = picked.text
  ui.toast('已随机换一条寄语，确认后点击保存生效', 'info')
}

function applyPreset(key: string, preset: { hello: string; text: string; siteTitle: string }) {
  form.value.hello = preset.hello
  form.value.text = preset.text
  form.value.siteTitle = preset.siteTitle
  ui.toast(`已套用模板「${presetLabels[key] || key}」，确认后点击保存生效`, 'info')
}

async function onSubmit() {
  if (!form.value.hello.trim()) {
    ui.toast('欢迎语不能为空', 'error')
    return
  }
  if (!form.value.text.trim()) {
    ui.toast('寄语内容不能为空', 'error')
    return
  }
  store.data.motto = clone(form.value)
  await store.saveAll('保存成功')
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold text-slate-900 dark:text-slate-100">寄语设置</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">首页展示的欢迎语、寄语和站点标题。</p>

      <form class="mt-5 space-y-4" @submit.prevent="onSubmit">
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">欢迎语（hello）</label>
          <input v-model="form.hello" type="text" placeholder="例如 Hello World !" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">寄语内容（text）</label>
          <textarea v-model="form.text" rows="3" placeholder="请输入寄语内容" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"></textarea>
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">站点标题（siteTitle）</label>
          <input v-model="form.siteTitle" type="text" placeholder="例如 52wa.top" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="randomQuote">🎲 随机一条</button>
          <button
            v-for="[key, preset] in presetEntries"
            :key="key"
            type="button"
            class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm"
            @click="applyPreset(key, preset)"
          >{{ presetLabels[key] || key }}模板</button>
          <span class="flex-1"></span>
          <button type="submit" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm">保存寄语</button>
        </div>
      </form>
    </div>

    <!-- [FIX-6] 1:1 预览卡整体恢复原版形态（旧后台 admin/index.html 寄语预览段）：
         深色渐变底（[FIX-5] 已恢复）+ 顶部信息行 + 实时走字时钟 pill + 域名大标拆分 + 玻璃引言卡。
         域名/正文字体为原版 Plus Jakarta Sans（admin-theme.css body 字体栈），字体引入见 motto 入口页与 FIX-REPORT-6。 -->
    <div class="preview-motto-card relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 p-3.5 text-white shadow-xl sm:p-5">
      <div class="mb-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
        <span class="flex items-center gap-1.5 text-indigo-300">
          <span class="h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>
          前台所见即所得渲染效果 (1:1 实时预览)
        </span>
        <span class="flex items-center gap-1 font-mono text-[10px] text-emerald-300">
          <span class="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400"></span>
          秒针走字
        </span>
      </div>

      <div class="mx-auto flex max-w-md flex-col items-center text-center">
        <div class="mb-3 flex items-center gap-2.5 sm:gap-3">
          <div class="flex items-center gap-2 rounded-full border border-white/20 bg-black/50 px-3 py-1 shadow-md backdrop-blur-md sm:py-1.5">
            <svg class="h-3.5 w-3.5 animate-pulse text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" stroke-width="2" />
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 7v5l3 3" />
            </svg>
            <span class="font-mono text-xs font-bold tracking-wider text-emerald-300 sm:text-sm">{{ clockText }}</span>
          </div>
          <div class="flex items-baseline text-xl font-extrabold tracking-tight drop-shadow-md sm:text-3xl">
            <span class="text-white">{{ siteParts.main }}</span><span class="text-lg font-light text-white/85 sm:text-2xl">{{ siteParts.sub }}</span>
          </div>
        </div>

        <div class="relative w-full select-none rounded-2xl border border-white/20 bg-white/10 p-4 text-left shadow-2xl backdrop-blur-xl sm:p-5">
          <div class="absolute left-3.5 top-2.5 font-serif text-xl leading-none text-white/45">&ldquo;</div>
          <div class="px-2 pb-0.5 pt-1">
            <div class="mb-1 font-sans text-sm font-bold tracking-wide drop-shadow sm:text-base">{{ helloDisplay }}</div>
            <div class="text-xs font-normal leading-relaxed text-white/[0.92] drop-shadow sm:text-sm">{{ textDisplay }}</div>
          </div>
          <div class="absolute bottom-1.5 right-3.5 font-serif text-xl leading-none text-white/45">&rdquo;</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* [FIX-6] 原版预览卡字体：旧后台 body 字体栈（public/css/admin-theme.css 第 31 行），
   域名大标即继承此栈以 Plus Jakarta Sans 800 字重呈现；字体文件由 motto 入口页按原版方式引 Google Fonts。 */
.preview-motto-card {
  font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}
</style>
