<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { api } from '@/lib/api'
import { MUSIC_SERVERS, MUSIC_TYPES, PLAYER_API_PRESETS, SONG_PRESETS } from '@/constants/presets'

const store = useNavStore()
const ui = useUiStore()

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))

function buildPlayerState() {
  const initial = clone(store.data.player || {
    enabled: false, dock: true, api: '', server: 'netease', type: 'playlist', id: '', volume: 0.7, autoplay: false
  })
  return {
    form: {
      enabled: !!initial.enabled,
      dock: !!initial.dock,
      api: initial.api || '',
      server: initial.server || 'netease',
      type: initial.type || 'playlist',
      id: initial.id || '',
      autoplay: !!initial.autoplay
    },
    volume: Math.round(Math.min(1, Math.max(0, Number(initial.volume ?? 0.7))) * 100)
  }
}

const initialState = buildPlayerState()
const form = ref(initialState.form)
const volumePercent = ref(initialState.volume)

watch(() => store.remoteVersion, () => {
  const next = buildPlayerState()
  form.value = next.form
  volumePercent.value = next.volume
})

const serverEntries = computed(() => Object.entries(MUSIC_SERVERS))
const typeEntries = computed(() => Object.entries(MUSIC_TYPES))
const songPresetEntries = computed(() => Object.entries(SONG_PRESETS))

function applyApiPreset(preset: { label: string; url: string }) {
  form.value.api = preset.url
  ui.toast(`已填入 API 预设「${preset.label}」`, 'info')
}

function applySongPreset(preset: { server: string; type: string; id: string; name: string }) {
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
  store.data.player = {
    ...clone(form.value),
    volume: Math.round(volumePercent.value) / 100
  }
  await store.saveAll('保存成功')
}

// ---- 在线测试 ----
const testing = ref(false)
const tested = ref(false)
const testError = ref('')
const songs = ref<Array<Record<string, any>>>([])

async function onTest() {
  if (!form.value.id.trim()) {
    ui.toast('请先填写歌单 / 歌曲 ID 再测试', 'error')
    return
  }
  testing.value = true
  tested.value = false
  testError.value = ''
  songs.value = []
  try {
    const res = await api.testMusic({
      server: form.value.server,
      type: form.value.type,
      id: form.value.id,
      api: form.value.api
    })
    const list = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : (Array.isArray(res?.songs) ? res.songs : []))
    songs.value = list
    tested.value = true
    if (!list.length) {
      ui.toast('测试完成，但没有拉到歌曲，请检查 API 地址与歌单 ID', 'info')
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

function songName(song: Record<string, any>) {
  return song.name || song.title || '未知歌曲'
}
function songAuthor(song: Record<string, any>) {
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
            <span class="text-sm text-slate-700 dark:text-slate-300">停靠模式（dock）</span>
          </label>
          <label class="flex items-center gap-3">
            <input v-model="form.autoplay" type="checkbox" class="h-5 w-5 accent-indigo-600" />
            <span class="text-sm text-slate-700 dark:text-slate-300">自动播放</span>
          </label>
        </div>

        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">API 地址</label>
          <input v-model="form.api" type="text" placeholder="例如 https://api.injahow.cn/meting/api" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
          <div class="mt-2 flex flex-wrap gap-2">
            <button
              v-for="preset in PLAYER_API_PRESETS"
              :key="preset.url"
              type="button"
              class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm"
              @click="applyApiPreset(preset)"
            >{{ preset.label }}</button>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-3">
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
              class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm"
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
      <ul v-else class="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
        <li v-for="(song, i) in songs" :key="i" class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{{ songName(song) }}</p>
            <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ songAuthor(song) }}</p>
          </div>
          <audio v-if="song.url" controls preload="none" :src="song.url" class="h-9 w-full max-w-xs"></audio>
          <span v-else class="text-xs text-slate-400">无试听地址</span>
        </li>
      </ul>
    </div>
  </div>
</template>
