<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import BaseDialog from '@/components/common/BaseDialog.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import DataTable from '@/components/common/DataTable.vue'
import { ICON_PRESETS, getCardEmoji } from '@/constants/presets'
import { sanitizeUrl } from '@/utils/url'

const store = useNavStore()
const ui = useUiStore()

const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o))

const columns = [
  { key: 'icon', label: '图标' },
  { key: 'name', label: '名称' },
  { key: 'link', label: '链接' },
  { key: 'actions', label: '操作' }
]

const rows = computed(() => store.data.links || [])

const modalOpen = ref(false)
const editingIndex = ref(-1)
const form = ref({ name: '', link: '', icon: '' })

const confirmOpen = ref(false)
const deleteIndex = ref(-1)
const deleteName = computed(() => {
  const item = (store.data.links || [])[deleteIndex.value]
  return item ? item.name : ''
})

function ensureList() {
  if (!Array.isArray(store.data.links)) store.data.links = []
  return store.data.links
}

function openAdd() {
  editingIndex.value = -1
  form.value = { name: '', link: '', icon: '' }
  modalOpen.value = true
}

function openEdit(index: number) {
  editingIndex.value = index
  form.value = clone(ensureList()[index])
  modalOpen.value = true
}

async function commitMutation(mutator: (list: any[]) => void, successMsg: string) {
  const beforeRemoteVersion = store.remoteVersion
  const snapshot = clone(ensureList())
  const list = ensureList()
  mutator(list)
  const ok = await store.saveAll(successMsg)
  if (!ok && store.remoteVersion === beforeRemoteVersion) {
    store.data.links = snapshot
  }
}

async function onSaveModal() {
  if (!form.value.name.trim()) {
    ui.toast('名称不能为空', 'error')
    return
  }
  if (!form.value.link.trim()) {
    ui.toast('链接不能为空', 'error')
    return
  }
  const idx = editingIndex.value
  const item = clone(form.value)
  modalOpen.value = false
  await commitMutation((list) => {
    if (idx >= 0) {
      list.splice(idx, 1, item)
    } else {
      list.push(item)
    }
  }, '保存成功')
}

function askDelete(index: number) {
  deleteIndex.value = index
  confirmOpen.value = true
}

async function onConfirmDelete() {
  if (deleteIndex.value < 0) return
  const idx = deleteIndex.value
  deleteIndex.value = -1
  await commitMutation((list) => {
    list.splice(idx, 1)
  }, '删除成功')
}

async function move(index: number, dir: number) {
  const list = ensureList()
  const target = index + dir
  if (target < 0 || target >= list.length) return
  await commitMutation((arr) => {
    const [item] = arr.splice(index, 1)
    arr.splice(target, 0, item)
  }, '排序已更新')
}

function safeHref(url: string) {
  return sanitizeUrl(url || '', { allowRelative: true }) || '#'
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div class="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-slate-100">快捷链接</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">首页卡片区的快捷入口，共 {{ rows.length }} 条。</p>
        </div>
        <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" @click="openAdd">新增链接</button>
      </div>

      <DataTable :columns="columns" :data="rows">
        <template #cell-icon="{ row }">
          <span class="text-xl" :title="row.icon">{{ getCardEmoji(row.icon) }}</span>
        </template>
        <template #cell-name="{ row }">
          <span class="font-medium text-slate-900 dark:text-slate-100">{{ row.name }}</span>
        </template>
        <template #cell-link="{ row }">
          <a :href="safeHref(row.link)" target="_blank" rel="noopener" class="break-all text-indigo-600 dark:text-indigo-400 hover:underline">{{ row.link }}</a>
        </template>
        <template #cell-actions="{ row }">
          <div class="flex flex-wrap gap-1.5">
            <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" :disabled="rows.indexOf(row) === 0" @click="move(rows.indexOf(row), -1)">上移</button>
            <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" :disabled="rows.indexOf(row) === rows.length - 1" @click="move(rows.indexOf(row), 1)">下移</button>
            <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="openEdit(rows.indexOf(row))">编辑</button>
            <button type="button" class="rounded-xl border border-red-300 dark:border-red-800 px-3 py-1.5 text-sm text-red-600 dark:text-red-400" @click="askDelete(rows.indexOf(row))">删除</button>
          </div>
        </template>
      </DataTable>
    </div>

    <BaseDialog :show="modalOpen" :title="editingIndex >= 0 ? '编辑链接' : '新增链接'" @close="modalOpen = false">
      <div class="space-y-4">
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">名称</label>
          <input v-model="form.name" type="text" placeholder="例如 网络面板" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">链接 URL</label>
          <input v-model="form.link" type="text" placeholder="https://example.com 或 /path" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">图标名称</label>
          <div class="flex items-center gap-3">
            <input v-model="form.icon" type="text" placeholder="例如 LaptopCode" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-2xl" title="当前图标预览">{{ getCardEmoji(form.icon) }}</span>
          </div>
        </div>
        <div>
          <p class="mb-2 text-sm text-slate-700 dark:text-slate-300">从预设图标中选择</p>
          <div class="grid grid-cols-4 gap-2 sm:grid-cols-6">
            <button
              v-for="preset in ICON_PRESETS"
              :key="preset.name"
              type="button"
              class="flex flex-col items-center gap-1 rounded-xl border px-2 py-2 text-xs"
              :class="form.icon === preset.name
                ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'"
              :title="preset.label"
              @click="form.icon = preset.name"
            >
              <span class="text-xl">{{ preset.emoji }}</span>
              <span class="w-full truncate text-center">{{ preset.label }}</span>
            </button>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <button type="button" class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="modalOpen = false">取消</button>
          <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" @click="onSaveModal">保存</button>
        </div>
      </template>
    </BaseDialog>

    <ConfirmDialog
      :show="confirmOpen" title="请确认" danger @cancel="confirmOpen = false"
      :message="`确定要删除链接「${deleteName}」吗？此操作保存后立即生效。`"
      @confirm="onConfirmDelete"
    />
  </div>
</template>
