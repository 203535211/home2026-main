<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { useNavFormSync } from '@/composables/useNavFormSync'
import { api } from '@/lib/api'
import { sanitizeUrl } from '@/utils/url'
import { MUSIC_SERVERS, MUSIC_TYPES, PLAYER_API_PRESETS, SONG_PRESETS } from '@/constants/presets'

const store = useNavStore()
const ui = useUiStore()

const clone = (o) => JSON.parse(JSON.stringify(o))

function readPlayer() {
  return clone(store.data.player || {
    enabled: false, dock: true, style: 'classic', mode: 'order', api: '', server: 'netease', type: 'playlist', id: '', volume: 0.7, autoplay: false
  })
}

function readForm() {
  const initial = readPlayer()
  const rawApi = (initial.api || '').trim()
  const normalizedApi = rawApi === 'https://api.injahow.cn/meting/api' ? 'https://api.injahow.cn/meting/' : rawApi
  const rawMode = initial.mode
  return {
    enabled: !!initial.enabled,
    dock: initial.dock !== false,
    style: initial.style === 'capsule' ? 'capsule' : 'classic',
    mode: (rawMode === 'random' || rawMode === 'single') ? rawMode : 'order',
    api: normalizedApi,
    server: initial.server || 'netease',
    type: initial.type || 'playlist',
    id: initial.id || '',
    autoplay: !!initial.autoplay
  }
}

function readVolumePercent() {
  const initial = readPlayer()
  return Math.round(Math.min(1, Math.max(0, Number(initial.volume ?? 0.7))) * 100)
}

const form = ref(readForm())
const volumePercent = ref(readVolumePercent())
const { markClean } = useNavFormSync(form, readForm, {
  extraRefs: [volumePercent],
  onSync: () => {
    volumePercent.value = readVolumePercent()
  }
})

const serverEntries = computed(() => {
  const entries = Object.entries(MUSIC_SERVERS)
  if (form.value.server && !(form.value.server in MUSIC_SERVERS)) {
    entries.push([form.value.server, `${form.value.server}（当前源不支持）`])
  }
  return entries
})
const typeEntries = computed(() => {
  const entries = Object.entries(MUSIC_TYPES)
  if (form.value.type && !(form.value.type in MUSIC_TYPES)) {
    entries.push([form.value.type, `${form.value.type}（当前源不支持）`])
  }
  return entries
})
const songPresetEntries = computed(() => Object.entries(SONG_PRESETS))

function applyApiPreset(preset) {
  form.value.api = preset.url
  ui.toast(`已填入 API 预设「${preset.label}」`, 'info')
}

function applySongPreset(preset) {
  form.value.server = preset.server
  form.value.type = preset.type
  form.value.id = preset.id
  ui.toast(`已填入歌单「${preset.name}」`, 'info')
}

async function onSubmit() {
  if (!form.value.id.trim()) {
    ui.toast('歌单 / 歌曲 ID 不能为空', 'error')
    return
  }
  const payload = {
    ...(store.data.player && typeof store.data.player === 'object' ? clone(store.data.player) : {}),
    ...clone(form.value),
    volume: Math.round(volumePercent.value) / 100
  }
  const ok = await store.saveWith((data) => {
    data.player = payload
  }, '保存成功')
  if (ok) markClean()
}

// ---- 在线测试 ----
const testing = ref(false)
const tested = ref(false)
const testError = ref('')
const testFallback = ref(false)
const songs = ref<any[]>([])
const previewListRef = ref<HTMLElement | null>(null)

function pauseAllPreviewAudios(exceptEl?: HTMLAudioElement | null) {
  if (!previewListRef.value) return
  previewListRef.value.querySelectorAll('audio').forEach((el) => {
    if (el !== exceptEl && !el.paused) {
      el.pause()
    }
  })
}

function onPreviewPlay(event: Event) {
  pauseAllPreviewAudios(event.target as HTMLAudioElement | null)
}

const ALLOWED_PROXY_HOSTS = ['api.injahow.cn', 'api.qijieya.cn', 'api.uomg.com']
const isNonWhitelistApi = computed(() => {
  const raw = form.value.api.trim()
  if (!raw || raw === '/api/music') return false
  try {
    const u = new URL(raw)
    return u.protocol !== 'https:' || !ALLOWED_PROXY_HOSTS.includes(u.hostname)
  } catch {
    return true
  }
})

async function onTest() {
  if (!form.value.id.trim()) {
    ui.toast('请先填写歌单 / 歌曲 ID 再测试', 'error')
    return
  }
  pauseAllPreviewAudios()
  testing.value = true
  tested.value = false
  testError.value = ''
  testFallback.value = false
  songs.value = []
  try {
    const { list, isFallback } = await api.testMusic({
      server: form.value.server,
      type: form.value.type,
      id: form.value.id,
      api: form.value.api
    })
    songs.value = list
    testFallback.value = isFallback
    tested.value = true
    if (!list.length) {
      ui.toast('测试完成，但没有拉到歌曲，请检查 API 地址与歌单 ID', 'info')
    } else if (isFallback) {
      ui.toast(`上游 API 或歌单不可达，已回退到内置离线歌单（${list.length} 首）`, 'warning')
    } else {
      ui.toast(`测试成功，共拉到 ${list.length} 首歌曲`, 'success')
    }
  } catch (e: any) {
    testError.value = e?.message || '请求失败'
    tested.value = true
    ui.toast('在线测试失败: ' + testError.value, 'error')
  } finally {
    testing.value = false
  }
}

function songName(song) {
  return song.name || song.title || '未知歌曲'
}
function songAuthor(song) {
  return song.author || song.artist || song.singer || '未知歌手'
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold text-slate-900 dark:text-slate-100">音乐播放器</h2>
      <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">配置首页音乐播放器的数据源与播放行为。</p>

      <form class="mt-5 space-y-4" @submit.prevent="onSubmit">
        <div class="flex flex-wrap gap-x-8 gap-y-3">
          <label class="flex items-center gap-3">
            <input v-model="form.enabled" type="checkbox" class="h-5 w-5 accent-indigo-600" />
            <span class="text-sm text-slate-700 dark:text-slate-300">启用播放器</span>
          </label>
          <label class="flex items-center gap-3">
            <input v-model="form.dock" type="checkbox" class="h-5 w-5 accent-indigo-600" />
            <span class="text-sm text-slate-700 dark:text-slate-300">自动贴边收起（dock）</span>
          </label>
          <label class="flex items-center gap-3">
            <input v-model="form.autoplay" type="checkbox" class="h-5 w-5 accent-indigo-600" />
            <span class="text-sm text-slate-700 dark:text-slate-300">自动播放</span>
          </label>
        </div>

        <div>
          <label class="mb-2 block text-sm text-slate-700 dark:text-slate-300">播放器样式</label>
          <div class="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              class="rounded-xl border p-3 text-left transition"
              :class="form.style === 'classic'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/60'
                : 'border-slate-300 dark:border-slate-700 hover:border-slate-400'"
              @click="form.style = 'classic'"
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-slate-900 dark:text-slate-100">经典彩虹卡片</span>
                <span v-if="form.style === 'classic'" class="text-xs font-medium text-indigo-600 dark:text-indigo-300">当前选择</span>
              </div>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">居中大碟片 + 白底控制条 + 内嵌搜索歌单 + 底部悬浮歌词（默认左侧窄耳标收起）</p>
            </button>
            <button
              type="button"
              class="rounded-xl border p-3 text-left transition"
              :class="form.style === 'capsule'
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/60'
                : 'border-slate-300 dark:border-slate-700 hover:border-slate-400'"
              @click="form.style = 'capsule'"
            >
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-slate-900 dark:text-slate-100">极简彩虹胶囊</span>
                <span v-if="form.style === 'capsule'" class="text-xs font-medium text-indigo-600 dark:text-indigo-300">当前选择</span>
              </div>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">紧凑单条毛玻璃胶囊 + 行内滚动歌词 + 弹窗歌单（同样支持左侧窄耳标贴边收起）</p>
            </button>
          </div>
        </div>

        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">API 地址</label>
          <input v-model="form.api" type="text" placeholder="例如 https://api.injahow.cn/meting/" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <div class="mt-2 flex flex-wrap gap-2">
            <button
              v-for="preset in PLAYER_API_PRESETS"
              :key="preset.url"
              type="button"
              class="rounded-xl border px-3 py-1.5 text-sm transition"
              :class="form.api.trim() === preset.url
                ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                : 'border-slate-300 dark:border-slate-700'"
              @click="applyApiPreset(preset)"
            >{{ preset.label }}</button>
          </div>
          <p v-if="isNonWhitelistApi" class="mt-2 text-xs text-amber-600 dark:text-amber-400">
            提示：当前代理白名单仅放行 HTTPS 协议的 api.injahow.cn / api.qijieya.cn / api.uomg.com，其余地址将在服务端自动回退至默认源。
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">默认播放模式</label>
            <select v-model="form.mode" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
              <option value="order">顺序播放</option>
              <option value="random">随机播放</option>
              <option value="single">单曲循环</option>
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">音乐平台（server）</label>
            <select v-model="form.server" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
              <option v-for="[value, label] in serverEntries" :key="value" :value="value">{{ label }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">类型（type）</label>
            <select v-model="form.type" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
              <option v-for="[value, label] in typeEntries" :key="value" :value="value">{{ label }}</option>
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">ID</label>
            <input v-model="form.id" type="text" placeholder="歌单 / 单曲 / 专辑 / 歌手 ID" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <p class="mb-2 text-sm text-slate-700 dark:text-slate-300">歌单预设（点击填入平台 / 类型 / ID）</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="[key, preset] in songPresetEntries"
              :key="key"
              type="button"
              class="rounded-xl border px-3 py-1.5 text-sm transition"
              :class="form.server === preset.server && form.type === preset.type && form.id.trim() === preset.id
                ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                : 'border-slate-300 dark:border-slate-700'"
              @click="applySongPreset(preset)"
            >{{ preset.name }}</button>
          </div>
        </div>

        <div>
          <label class="mb-1.5 flex items-center justify-between text-sm text-slate-700 dark:text-slate-300">
            <span>默认音量</span>
            <span class="text-slate-500 dark:text-slate-400">{{ volumePercent }}%</span>
          </label>
          <input v-model.number="volumePercent" type="range" min="0" max="100" step="1" class="w-full accent-indigo-600" />
        </div>

        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" :disabled="testing" @click="onTest">
            {{ testing ? '测试中…' : '在线测试' }}
          </button>
          <button type="submit" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm">保存播放器设置</button>
        </div>
      </form>
    </div>

    <div v-if="tested" class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h3 class="text-sm font-medium text-slate-700 dark:text-slate-300">测试结果</h3>
      <p v-if="testError" class="mt-3 rounded-xl bg-red-50 dark:bg-red-950 px-4 py-2.5 text-sm text-red-600 dark:text-red-300">
        拉取失败：{{ testError }}
      </p>
      <p v-else-if="!songs.length" class="mt-3 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-500 dark:text-slate-400">
        没有拉到任何歌曲，请检查 API 地址、平台与 ID 是否正确。
      </p>
      <template v-else>
        <p v-if="testFallback" class="mt-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 px-4 py-2.5 text-sm text-amber-700 dark:text-amber-300">
          提示：所填外部歌单 / API 暂不可达，以下为内置兜底离线歌单，保存前请核对配置。
        </p>
        <ul ref="previewListRef" class="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
          <li v-for="(song, i) in songs" :key="i" class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{{ songName(song) }}</p>
              <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ songAuthor(song) }}</p>
            </div>
            <audio v-if="sanitizeUrl(song.url || '', { allowRelative: true })" controls preload="none" :src="sanitizeUrl(song.url || '', { allowRelative: true })" class="h-9 w-full max-w-xs" @play="onPreviewPlay"></audio>
            <span v-else class="text-xs text-slate-400">无试听地址</span>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>
