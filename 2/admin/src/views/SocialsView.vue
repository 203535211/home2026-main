<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import BaseDialog from '@/components/common/BaseDialog.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import DataTable from '@/components/common/DataTable.vue'
import { SOCIAL_PRESETS } from '@/constants/presets'
import { sanitizeUrl } from '@/utils/url'

const store = useNavStore()
const ui = useUiStore()

const clone = (o) => JSON.parse(JSON.stringify(o))

const columns = [
  { key: 'icon', label: '图标' },
  { key: 'name', label: '名称' },
  { key: 'tip', label: '提示文字' },
  { key: 'url', label: '链接' },
  { key: 'actions', label: '操作' }
]

const rows = computed(() => store.data.socials || [])
const presetEntries = computed(() => Object.entries(SOCIAL_PRESETS))

const modalOpen = ref(false)
const editingIndex = ref(-1)
const form = ref({ name: '', icon: '', tip: '', url: '' })

const confirmOpen = ref(false)
const deleteIndex = ref(-1)
const deleteName = computed(() => {
  const item = (store.data.socials || [])[deleteIndex.value]
  return item ? item.name : ''
})

function ensureList() {
  if (!Array.isArray(store.data.socials)) store.data.socials = []
  return store.data.socials
}

function openAdd() {
  editingIndex.value = -1
  form.value = { name: '', icon: '', tip: '', url: '' }
  modalOpen.value = true
}

function openEdit(index) {
  const item = ensureList()[index]
  if (!item) return
  editingIndex.value = index
  form.value = clone(item)
  modalOpen.value = true
}

function applyPreset(preset) {
  form.value = clone(preset)
  ui.toast(`已填入预设「${preset.name}」，可继续修改后保存`, 'info')
}

async function onSaveModal() {
  if (!form.value.name.trim()) {
    ui.toast('名称不能为空', 'error')
    return
  }
  if (!form.value.url.trim()) {
    ui.toast('链接不能为空', 'error')
    return
  }
  const idx = editingIndex.value
  const payload = clone(form.value)
  modalOpen.value = false
  await store.saveWith((data) => {
    if (!Array.isArray(data.socials)) data.socials = []
    if (idx >= 0) {
      data.socials.splice(idx, 1, payload)
    } else {
      data.socials.push(payload)
    }
  }, '保存成功')
}

function askDelete(index) {
  deleteIndex.value = index
  confirmOpen.value = true
}

async function onConfirmDelete() {
  const idx = deleteIndex.value
  confirmOpen.value = false
  deleteIndex.value = -1
  if (idx < 0) return
  await store.saveWith((data) => {
    if (!Array.isArray(data.socials)) data.socials = []
    data.socials.splice(idx, 1)
  }, '删除成功')
}

async function move(index, dir) {
  const list = ensureList()
  const target = index + dir
  if (target < 0 || target >= list.length) return
  await store.saveWith((data) => {
    if (!Array.isArray(data.socials)) data.socials = []
    if (target < 0 || target >= data.socials.length) return
    const [item] = data.socials.splice(index, 1)
    if (item) data.socials.splice(target, 0, item)
  }, '排序已更新')
}
</script>

<template>
  <div class="space-y-4">
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div class="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold text-slate-900 dark:text-slate-100">社交链接</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">首页的社交账号入口，共 {{ rows.length }} 条。</p>
        </div>
        <button type="button" class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-sm" @click="openAdd">新增链接</button>
      </div>

      <DataTable :columns="columns" :data="rows">
        <template #cell-icon="{ row }">
          <!-- [FIX-11] 图标是纯白字形+透明底（为深色首页设计），浅色底上不可见：垫深 slate 圆角底复刻首页语境，白字形在浅/深模式下都可见 -->
          <img v-if="sanitizeUrl(row.icon, { allowRelative: true, allowDataUrl: true })" :src="sanitizeUrl(row.icon, { allowRelative: true, allowDataUrl: true })" :alt="row.name" class="h-8 w-8 rounded-lg bg-slate-900 object-contain p-1 dark:bg-slate-800" loading="lazy" />
          <span v-else class="text-slate-400">—</span>
        </template>
        <template #cell-name="{ row }">
          <span class="font-medium text-slate-900 dark:text-slate-100">{{ row.name }}</span>
        </template>
        <template #cell-tip="{ row }">
          <span class="text-slate-600 dark:text-slate-300">{{ row.tip }}</span>
        </template>
        <template #cell-url="{ row }">
          <a :href="sanitizeUrl(row.url, { allowRelative: true, allowMailto: true }) || '#'" target="_blank" rel="noopener noreferrer" class="break-all text-indigo-600 dark:text-indigo-400 hover:underline">{{ row.url }}</a>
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

    <BaseDialog :show="modalOpen" :title="editingIndex >= 0 ? '编辑社交链接' : '新增社交链接'" @close="modalOpen = false">
      <div class="space-y-4">
        <div>
          <p class="mb-2 text-sm text-slate-700 dark:text-slate-300">常用预设（点击填入表单）</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="[key, preset] in presetEntries"
              :key="key"
              type="button"
              class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm"
              @click="applyPreset(preset)"
            >{{ preset.name }}</button>
          </div>
        </div>

        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">名称</label>
          <input v-model="form.name" type="text" placeholder="例如 Github" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">图标路径</label>
          <div class="flex items-center gap-3">
            <input v-model="form.icon" type="text" placeholder="例如 /images/icon/github.png" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
            <!-- [FIX-11] 同列表：预览底由近白 bg-slate-100 改为深 slate，与列表口径一致，白字形可见 -->
            <img v-if="sanitizeUrl(form.icon, { allowRelative: true, allowDataUrl: true })" :src="sanitizeUrl(form.icon, { allowRelative: true, allowDataUrl: true })" :alt="form.name" class="h-10 w-10 shrink-0 rounded-xl bg-slate-900 dark:bg-slate-800 object-contain p-1" />
          </div>
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">提示文字</label>
          <input v-model="form.tip" type="text" placeholder="鼠标悬停时展示的提示" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="mb-1.5 block text-sm text-slate-700 dark:text-slate-300">链接 URL</label>
          <input v-model="form.url" type="text" placeholder="https://example.com 或 mailto:you@example.com" class="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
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
      :message="`确定要删除社交链接「${deleteName}」吗？此操作保存后立即生效。`"
      @confirm="onConfirmDelete"
    />
  </div>
</template>
