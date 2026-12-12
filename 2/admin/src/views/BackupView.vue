<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">导出备份</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">将当前全部配置导出为 JSON 文件。</p>
      <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" @click="onExport">导出备份</button>
    </div>

    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">导入备份</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">选择之前导出的 JSON 文件导入，缺失的配置段将用默认值补齐，导入后立即保存。</p>
      <input ref="fileInput" type="file" accept=".json,application/json" class="hidden" @change="onImportFile" />
      <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="fileInput?.click()">选择文件导入</button>
    </div>

    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1">本地快照</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">每次保存会自动记录快照（最多保留 5 条），也可以手动创建。</p>
      <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm mb-4" @click="onCreateSnapshot">手动建快照</button>

      <div v-if="!snapshots.length" class="text-sm text-slate-400">暂无快照</div>
      <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
        <li v-for="(snap, index) in snapshots" :key="index" class="flex items-center justify-between gap-3 py-3">
          <div class="min-w-0">
            <p class="text-sm font-medium truncate">{{ snap.label || '快照' }}</p>
            <p class="text-xs text-slate-500 dark:text-slate-400">{{ formatTime(snap.at) }}</p>
          </div>
          <button type="button" class="shrink-0 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="askRollback(snap)">回滚</button>
        </li>
      </ul>
    </div>

    <div class="rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-5">
      <h2 class="text-base font-semibold mb-1 text-red-600 dark:text-red-400">恢复出厂</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400 mb-4">将全部配置恢复为默认数据，此操作会覆盖当前配置。</p>
      <button type="button" class="rounded-xl bg-red-600 hover:bg-red-500 text-white px-4 py-2 text-sm" @click="showFactoryConfirm = true">恢复出厂</button>
    </div>

    <ConfirmDialog :show="showFactoryConfirm" title="请确认" danger @cancel="showFactoryConfirm = false" message="确定要恢复出厂设置吗？全部配置将被默认数据覆盖。" @confirm="onFactoryReset" />
    <ConfirmDialog :show="showRollbackConfirm" title="请确认" danger @cancel="showRollbackConfirm = false" :message="rollbackMessage" @confirm="onRollback" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore, recordSnapshot, readSnapshots } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { DEFAULT_DATA } from '@/constants/presets'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'

const clone = (o) => JSON.parse(JSON.stringify(o))

const store = useNavStore()
const ui = useUiStore()

const fileInput = ref<HTMLInputElement | null>(null)
const snapshots = ref<any[]>(readSnapshots())
const showFactoryConfirm = ref(false)
const showRollbackConfirm = ref(false)
const pendingSnapshot = ref<any>(null)

const rollbackMessage = computed(() => {
  if (!pendingSnapshot.value) return '确定要回滚到该快照吗？当前配置将被覆盖。'
  return `确定要回滚到「${pendingSnapshot.value.label || '快照'}」（${formatTime(pendingSnapshot.value.at)}）吗？当前配置将被覆盖。`
})

function formatTime(at) {
  if (!at) return ''
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? String(at) : d.toLocaleString()
}

function refreshSnapshots() {
  snapshots.value = readSnapshots()
}

function onExport() {
  const date = new Date().toISOString().slice(0, 10)
  const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `wuming_backup_${date}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function mergeSnapshotWithDefaults(raw: any) {
  const merged: Record<string, any> = { ...clone(DEFAULT_DATA), ...(raw || {}) }
  for (const k of Object.keys(DEFAULT_DATA)) {
    if (merged[k] === undefined || merged[k] === null) merged[k] = clone((DEFAULT_DATA as Record<string, any>)[k])
  }
  return merged
}

async function onImportFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return

  let parsed
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    ui.toast('导入失败：文件不是有效的 JSON', 'error')
    return
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (!Array.isArray(parsed.links) && !Array.isArray(parsed.sites))) {
    ui.toast('导入失败：备份文件必须包含 links 或 sites 数组', 'error')
    return
  }

  const merged = mergeSnapshotWithDefaults(parsed)

  const ok = await store.saveWith(() => merged, '导入成功')
  if (ok) refreshSnapshots()
}

async function onFactoryReset() {
  showFactoryConfirm.value = false
  const ok = await store.saveWith(() => clone(DEFAULT_DATA), '保存成功')
  if (ok) refreshSnapshots()
}

function onCreateSnapshot() {
  recordSnapshot(store.data, '手动快照')
  refreshSnapshots()
  ui.toast('快照已创建', 'success')
}

function askRollback(snap) {
  pendingSnapshot.value = snap
  showRollbackConfirm.value = true
}

async function onRollback() {
  showRollbackConfirm.value = false
  if (!pendingSnapshot.value) return
  const snapData = mergeSnapshotWithDefaults(clone(pendingSnapshot.value.data))
  pendingSnapshot.value = null
  const ok = await store.saveWith(() => snapData, '回滚成功')
  if (ok) refreshSnapshots()
}
</script>
