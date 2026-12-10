<template>
  <BaseDialog :show="ui.kvDiagOpen" title="存储诊断" @close="ui.kvDiagOpen = false">
    <div class="space-y-3 text-sm">
      <p>KV 状态：
        <span class="font-semibold" :class="nav.kvBound ? 'text-emerald-500' : 'text-amber-500'">{{ nav.kvBound ? '已连接' : '未绑定 / 本地模式' }}</span>
      </p>
      <!-- [DUAL] KV 绑定名优先用新字段 kvBindingName，回退旧 bindingName -->
      <p>KV 绑定名：<code class="font-mono">{{ nav.kvBindingName || nav.bindingName || auth.bindingName || '（未知）' }}</code></p>
      <p>数据来源：<code class="font-mono">{{ nav.source || '—' }}</code></p>
      <!-- [DUAL] 双兼容存储诊断；仅新后端返回 storageMode 时显示，旧后端自动隐藏 -->
      <template v-if="nav.storageMode">
        <p>解析模式：<code class="font-mono">{{ storageModeText }}</code></p>
        <p>D1 绑定名：<code class="font-mono">{{ nav.d1BindingName || '（未绑定）' }}</code></p>
        <!-- [FIX-4] 双写一节（Ted：双写放在点击胶囊的探测里面）：启用状态、主/副、同步、播种、绑定名、主存来源 -->
        <div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
          <p class="font-semibold text-slate-600 dark:text-slate-300">双写</p>
          <p>双写状态：<span class="font-semibold" :class="dualWriteOn ? 'text-emerald-500' : 'text-slate-400'">{{ dualWriteOn ? '已启用（KV + D1 同步双写）' : '未启用（单存储）' }}</span></p>
          <template v-if="dualWriteOn">
            <p>主存储：<code class="font-mono font-semibold" :class="primaryValueClass">{{ primaryDriverText }}</code>（副存：<code class="font-mono">{{ secondaryDriverText }}</code>）</p>
            <p>主存来源：<code class="font-mono">{{ primarySourceText }}</code></p>
            <p>手动指定（顶栏胶囊）：<code class="font-mono">{{ nav.primaryOverride ? primaryOverrideText : '未指定（自动）' }}</code><span v-if="nav.overrideIgnored" class="text-amber-500">（当前被忽略：目标未绑定或未就绪）</span></p>
            <p>双绑阶段：<code class="font-mono">{{ dualPhaseText }}</code></p>
            <p v-if="nav.seedState">播种状态：<code class="font-mono">{{ nav.seedState }}</code></p>
            <p>副存同步状态：<span class="font-semibold" :class="nav.syncPending ? 'text-amber-500' : 'text-emerald-500'">{{ nav.syncPending ? '待同步（副存有未同步数据，将自动自愈）' : '已同步' }}</span></p>
            <p>绑定名：KV <code class="font-mono">{{ nav.kvBindingName || nav.bindingName || '（未知）' }}</code> · D1 <code class="font-mono">{{ nav.d1BindingName || '（未绑定）' }}</code></p>
          </template>
          <template v-else>
            <p>主存储：<code class="font-mono font-semibold" :class="primaryValueClass">{{ primaryDriverText }}</code></p>
            <p>主存来源：<code class="font-mono">{{ primarySourceText }}</code></p>
            <p v-if="nav.primaryOverride">手动指定（顶栏胶囊）：<code class="font-mono">{{ primaryOverrideText }}</code><span v-if="nav.overrideIgnored" class="text-amber-500">（当前被忽略：目标未绑定）</span></p>
          </template>
        </div>
      </template>
      <div>
        <p class="mb-1 text-slate-500 dark:text-slate-400">服务端环境变量名（已过滤敏感名）：</p>
        <div class="flex flex-wrap gap-1.5">
          <span v-for="k in (nav.envKeys.length ? nav.envKeys : auth.envKeys)" :key="k" class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-mono text-xs">{{ k }}</span>
          <span v-if="!(nav.envKeys.length ? nav.envKeys : auth.envKeys).length" class="text-slate-400">（无数据，点下方重新探测）</span>
        </div>
      </div>
      <div class="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
        <p class="font-semibold text-slate-600 dark:text-slate-300">未绑定时三步处理：</p>
        <p>1. 在 Cloudflare Pages 项目 → Settings → Functions → Bindings 中添加绑定；</p>
        <p>2. KV 命名空间变量名填 <code>KV</code>，D1 数据库变量名填 <code>DB</code>（双绑自动双写）；</p>
        <p>3. 重新部署后回到本页点「重新探测」。</p>
      </div>
    </div>
    <template #footer>
      <button class="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm" @click="ui.kvDiagOpen = false">关闭</button>
      <button class="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-1.5 text-sm" @click="onRefresh">重新探测</button>
    </template>
  </BaseDialog>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import BaseDialog from '@/components/common/BaseDialog.vue'
import { useUiStore } from '@/stores/ui'
import { useNavStore } from '@/stores/nav'
import { useAuthStore } from '@/stores/auth'
const ui = useUiStore(); const nav = useNavStore(); const auth = useAuthStore()
async function onRefresh() { await nav.refreshDiag(); ui.toast('已重新探测', 'info') }
// [DUAL] 存储诊断字段的中文文案映射（原始值兜底直显，避免出现 undefined）
const STORAGE_MODE_LABELS: Record<string, string> = { kv: 'KV', d1: 'D1', dual: '双写（KV + D1）' }
const DUAL_PHASE_LABELS: Record<string, string> = { seeding: '播种中（KV 主读）', d1_primary: 'D1 主读' }
const DRIVER_LABELS: Record<string, string> = { kv: 'KV', d1: 'D1' }
const PRIMARY_SOURCE_LABELS: Record<string, string> = { override: '手动切换（顶栏胶囊）', 'seed-gate': '自动（播种门）', single: '单存储（无可切换）' }

const storageModeText = computed(() => STORAGE_MODE_LABELS[nav.storageMode] || nav.storageMode)
const dualPhaseText = computed(() => DUAL_PHASE_LABELS[nav.dualPhase] || nav.dualPhase || '—')
const currentPrimary = computed(() => nav.primary || nav.primaryDriver || '')
const primaryDriverText = computed(() => DRIVER_LABELS[currentPrimary.value] || currentPrimary.value || '—')
// [FIX-4] 双写一节的派生文案：副存 = 可用存储里非主存的那个；主存来源区分手动切换/自动（播种门）/单存储
const dualWriteOn = computed(() => nav.dualWrite || nav.storageMode === 'dual')
const secondaryDriverText = computed(() => (currentPrimary.value === 'd1' ? 'KV' : currentPrimary.value === 'kv' ? 'D1' : '—'))
const primarySourceText = computed(() => PRIMARY_SOURCE_LABELS[nav.primarySource] || nav.primarySource || '—')
const primaryOverrideText = computed(() => DRIVER_LABELS[nav.primaryOverride] || nav.primaryOverride || '—')
// [FIX-4 配色] 主存标识色与顶栏胶囊同规则：D1 绿、KV 蓝
const primaryValueClass = computed(() => (currentPrimary.value === 'd1' ? 'text-emerald-500' : currentPrimary.value === 'kv' ? 'text-blue-500' : ''))
</script>
