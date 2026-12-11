<template>
  <div class="space-y-4 md:space-y-6">
    <!-- [FIX-3] 欢迎大卡：参照 Ted 另一个项目（直播源管理系统）概览页的 hero 卡版式——
         状态胶囊（与真实 KV 状态挂钩）+ 大标题 + 说明 + 主/次两个跳转按钮 -->
    <div class="card p-6 md:p-8">
      <span
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
        :class="nav.kvBound
          ? 'border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
          : 'border-gray-200 bg-gray-50 text-gray-500 dark:border-dark-600 dark:bg-dark-800 dark:text-dark-300'"
      >
        <Icon name="bolt" size="xs" />
        {{ nav.kvBound ? '导航站运行中 · KV 已连接' : '导航站运行中' }}
      </span>
      <h2 class="mt-4 text-2xl font-bold text-gray-900 dark:text-white md:text-[28px]">欢迎回来，管理员</h2>
      <p class="mt-2 max-w-xl text-sm leading-6 text-gray-500 dark:text-dark-400">
        无名导航站管理后台 — 在这里管理网站书签、公告、社交图标与站点配置，所有修改都会整表保存到 {{ saveTargetName }}。
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <a href="/admin/links/" class="btn btn-primary">
          <Icon name="link" size="sm" />
          管理网站列表
        </a>
        <a href="/admin/backup/" class="btn btn-secondary">
          <Icon name="database" size="sm" />
          数据备份
        </a>
      </div>
    </div>

    <!-- [FIX-3] 统计砖：参照图版式——标签在上、大数字、底部一行小字说明、彩色图标方块在右侧。
         不再用上游 StatCard（其图标在左侧）；图标组件沿用 FIX-2 修好的 8 个传参组件，
         数字与说明全部来自 nav store 的真实数据，不编造。手机单列、桌面多列。 -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="tile in tiles" :key="tile.title" class="card p-5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="truncate text-sm text-gray-500 dark:text-dark-400">{{ tile.title }}</p>
            <p class="mt-1.5 truncate text-[28px] font-bold leading-9 text-gray-900 dark:text-white">{{ tile.value }}</p>
          </div>
          <div class="stat-icon flex-shrink-0" :class="tile.iconClass">
            <component :is="tile.icon" class="h-6 w-6" aria-hidden="true" />
          </div>
        </div>
        <p class="mt-3 truncate text-xs text-gray-400 dark:text-dark-500">{{ tile.desc }}</p>
      </div>
    </div>

    <div class="card p-5 text-sm">
      <h3 class="mb-3 text-base font-semibold text-gray-900 dark:text-white">运行明细</h3>
      <div class="grid gap-2 sm:grid-cols-2">
        <p class="text-gray-500 dark:text-dark-400">数据存储：<span class="font-mono text-gray-700 dark:text-gray-200">{{ storageSummary }}</span></p>
        <p class="text-gray-500 dark:text-dark-400">播放器：<span class="text-gray-700 dark:text-gray-200">{{ MUSIC_SERVERS[player.server] || player.server || '—' }} · {{ MUSIC_TYPES[player.type] || player.type || '—' }} · ID: {{ player.id || '未设置' }}</span></p>
        <p class="text-gray-500 dark:text-dark-400">公告内容：<span class="text-gray-700 dark:text-gray-200">{{ announcement.text || '（暂无公告）' }}</span></p>
        <p class="text-gray-500 dark:text-dark-400">寄语：<span class="text-gray-700 dark:text-gray-200">{{ motto.hello || '—' }} {{ motto.text || '' }}</span></p>
        <p class="text-gray-500 dark:text-dark-400">延迟状态：<span class="text-gray-700 dark:text-gray-200"><template v-if="pingMs === null && !pingError">—</template><template v-else><span class="mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle" :class="pingDotClass" :title="pingBadge"></span>{{ pingText }}<template v-if="!pingError && pingColoText">（{{ pingColoText }}）</template></template>（到 Cloudflare 边缘节点的往返耗时）</span></p>
        <p class="text-gray-500 dark:text-dark-400">上次云端更新：<span class="font-mono text-gray-700 dark:text-gray-200">{{ nav.updatedAt || '—' }}</span></p>
      </div>
      <div class="mt-3 flex flex-wrap gap-2">
        <button class="btn btn-secondary" @click="ui.kvDiagOpen = true">打开存储诊断</button>
        <button class="btn btn-secondary" @click="measurePing">重新测延迟</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, onUnmounted, ref } from 'vue'
import Icon from '@/components/icons/Icon.vue'
import { useNavStore } from '@/stores/nav'
import { useUiStore } from '@/stores/ui'
import { MUSIC_SERVERS, MUSIC_TYPES } from '@/constants/presets'

// [FIX-2] 统计卡图标空白根因：此前只传了 icon-variant（底色），从未传 icon 本体，
// 而上游 StatCard 的图标区是 <component v-if="icon" :is="icon">，没传就只剩空色块。
// 这里用上游 Icon 组件（图标名均取自上游 Icon.vue 图标集实际存在的 key）包一层组件传入。
// [FIX-3] 这些图标组件改由下方 tiles 在自绘统计砖（图标在右侧）中复用，不再走 StatCard。
type StatIconName = 'link' | 'globe' | 'users' | 'grid' | 'database' | 'play' | 'bell' | 'bolt'
const makeStatIcon = (name: StatIconName) =>
  defineComponent({ render: () => h(Icon, { name, size: 'lg' }) })
const LinkStatIcon = makeStatIcon('link')
const GlobeStatIcon = makeStatIcon('globe')
const UsersStatIcon = makeStatIcon('users')
const GridStatIcon = makeStatIcon('grid')
const DatabaseStatIcon = makeStatIcon('database')
const PlayStatIcon = makeStatIcon('play')
const BellStatIcon = makeStatIcon('bell')
const BoltStatIcon = makeStatIcon('bolt')

const nav = useNavStore()
const ui = useUiStore()
const player = computed<any>(() => nav.data.player || {})
const announcement = computed<any>(() => nav.data.announcement || {})
const motto = computed<any>(() => nav.data.motto || {})

// [FIX-10] 运行明细「数据存储」：按 nav store 真实存储状态拼装。旧文案标签写死「KV 绑定」，
// 在 D1 单模式下值却回退成来源标识 cloudflare_d1，标签与值错位（Ted 实测截图）。
// 只用 store 已有字段；旧后端未提供 storageMode 时回退显示 source/bindingName 原值。
const storageSummary = computed(() => {
  const mode = nav.storageMode
  const primary = nav.primary || nav.primaryDriver
  if (mode === 'd1') {
    const id = nav.source || nav.bindingName
    return id ? `D1（${id}）` : 'D1'
  }
  if (mode === 'kv') {
    const id = nav.bindingName || nav.source
    return id ? `KV（${id}）` : 'KV'
  }
  if (mode === 'dual') {
    const base = primary === 'd1' ? 'D1 主 · 双写' : primary === 'kv' ? 'KV 主 · 双写' : '双写'
    return nav.source ? `${base}（${nav.source}）` : base
  }
  return nav.bindingName || nav.source || '—'
})

// [FIX-30] 存储状态砖：跟随实际存储状态，数据源与顶栏胶囊、侧边栏状态行同源
// （nav.storageMode / nav.primary，FIX-19/20 口径），不再写死 KV——本站只绑 D1 时
// 旧砖报「KV 连接状态 / 未绑定」，是在报一个没在用的存储（Ted 线上反馈）。
// storageMode 缺失（旧后端）时回退 kvBound 口径，与顶栏胶囊的降级一致。
const storageTile = computed(() => {
  const mode = nav.storageMode
  const primary = nav.primary || nav.primaryDriver
  const nameOf = (k: string) => (k === 'd1' ? 'D1' : 'KV')
  if (mode === 'd1' || mode === 'kv') {
    const name = nameOf(mode)
    return { title: `${name} 连接状态`, value: '已连接', desc: `配置保存到 Cloudflare ${name}`, connected: true }
  }
  if (mode === 'dual') {
    const name = nameOf(primary === 'kv' ? 'kv' : 'd1')
    return { title: `${name} 连接状态`, value: '已连接', desc: `双存储 · ${name} 主，配置保存到 Cloudflare ${name}`, connected: true }
  }
  if (nav.kvBound) {
    return { title: 'KV 连接状态', value: '已连接', desc: kvTileDesc.value, connected: true }
  }
  return { title: '存储连接状态', value: '未连接', desc: '未绑定存储，当前为本地模式', connected: false }
})

// [FIX-10] KV 连接状态砖的 desc：绑定名只展示 KV 自己的——kvBindingName 优先；旧后端无此
// 字段时回退 bindingName，但仅限 KV 已绑定（saveAll 在 D1 主模式下会把 D1 绑定名写进
// bindingName，KV 未绑定时拿它配「绑定：」会把 D1 标识挂到 KV 砖上）。无绑定名时按当前
// 主存储显示保存去向，不再写死 Cloudflare KV。
// [FIX-30] 现仅作 storageTile 的旧后端回退分支 desc 使用。
const kvTileDesc = computed(() => {
  const kvName = nav.kvBindingName || (nav.kvBound ? nav.bindingName : '')
  if (kvName) return `绑定：${kvName}`
  const primary = nav.primary || nav.primaryDriver || nav.storageMode
  if (primary === 'd1') return '配置保存到 Cloudflare D1'
  if (primary === 'kv') return '配置保存到 Cloudflare KV'
  return '配置保存到云端存储'
})

// [FIX-10 追加] 欢迎卡「整表保存到 X」的 X：与 kvTileDesc 同口径，跟随当前主存储，不写死 KV
const saveTargetName = computed(() => {
  const primary = nav.primary || nav.primaryDriver || nav.storageMode
  if (primary === 'd1') return 'Cloudflare D1'
  if (primary === 'kv') return 'Cloudflare KV'
  return '云端存储'
})

// [FIX-3] 统计砖数据：6 张，数字/状态/说明全部取自 nav store 真实数据（不编造）；
// 公告与延迟仍在下方「运行明细」卡里展示（announcement / pingBadge 逻辑不变）。
const tiles = computed(() => [
  {
    title: '网站书签',
    value: nav.data.links?.length || 0,
    desc: `分布在 ${nav.data.categories?.length || 0} 个分类中`,
    icon: LinkStatIcon,
    iconClass: 'bg-primary-100 text-primary-600 dark:bg-primary-900/30 dark:text-primary-400'
  },
  {
    title: '子工具站点',
    value: nav.data.sites?.length || 0,
    desc: '前台子工具页面入口',
    icon: GlobeStatIcon,
    iconClass: 'bg-sky-100 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400'
  },
  {
    title: '社交图标',
    value: nav.data.socials?.length || 0,
    desc: '标语区展示的社交链接',
    icon: UsersStatIcon,
    iconClass: 'bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400'
  },
  {
    title: '分类',
    value: nav.data.categories?.length || 0,
    desc: '用于组织书签的分组',
    icon: GridStatIcon,
    iconClass: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'
  },
  {
    // [FIX-30] 存储状态砖：标题/值/说明随实际存储状态（storageTile），配色沿用旧口径
    // （已连接 = 翠绿，未连接 = 琥珀警示），图标仍为数据库图标。
    title: storageTile.value.title,
    value: storageTile.value.value,
    desc: storageTile.value.desc,
    icon: DatabaseStatIcon,
    iconClass: storageTile.value.connected
      ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
      : 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400'
  },
  {
    title: '音乐播放器',
    value: player.value.enabled ? '已开启' : '已停用',
    desc: `${MUSIC_SERVERS[player.value.server] || player.value.server || '—'} · ${MUSIC_TYPES[player.value.type] || player.value.type || '—'}`,
    icon: PlayStatIcon,
    iconClass: 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
  }
])

// [FIX-14] 延迟测法恢复旧后台 network-ping.js 口径（Ted 定）：测轻量接口 /ping 的往返
// 耗时（= 浏览器到 Cloudflare 边缘节点），不再拿整份 /api/nav 计时——那把 D1 读全表的
// 时间也算进去，数字虚高且看不到接入机房。/ping 返回 {colo, httpProtocol, country...}。
// 机房中文对照表照抄旧 network-ping.js 的 COLO_MAP 全表。
const COLO_MAP: Record<string, string> = {
  TPE: '台北',
  KHH: '高雄',
  HKG: '香港',
  MFM: '澳门',
  NRT: '东京(成田)',
  HND: '东京(羽田)',
  KIX: '大阪',
  ICN: '首尔',
  SIN: '新加坡',
  BKK: '曼谷',
  KUL: '吉隆坡',
  SJC: '圣何塞(美西)',
  LAX: '洛杉矶(美西)',
  SFO: '旧金山',
  SEA: '西雅图',
  ORD: '芝加哥',
  DFW: '达拉斯',
  JFK: '纽约(美东)',
  IAD: '阿什本(美东)',
  FRA: '法兰克福(德国)',
  LHR: '伦敦(英国)',
  CDG: '巴黎(法国)',
  AMS: '阿姆斯特丹',
  SYD: '悉尼',
  MEL: '墨尔本',
  LOCAL: '本地开发节点',
  DEV: '本地环境'
}

const pingMs = ref<number | null>(null)
const pingError = ref(false)
const pingColo = ref('')
const pingProtocol = ref('')
const pingText = computed(() =>
  pingError.value ? '异常' : pingMs.value === null ? '未测' : pingMs.value + ' ms'
)
// [FIX-14] 分档换回旧版（轻量探测口径）：<180 极佳 / 180–320 良好 / >320 拥堵；
// 异常态同样红点 + title「异常」。圆点样式语言沿用 FIX-10（色点 + 同色浅色光晕）。
const pingBadge = computed(() =>
  pingError.value
    ? '异常'
    : pingMs.value === null
      ? ''
      : pingMs.value < 180
        ? '极佳'
        : pingMs.value <= 320
          ? '良好'
          : '拥堵'
)
const pingDotClass = computed(() =>
  pingError.value
    ? 'bg-red-500 ring-4 ring-red-500/20'
    : pingMs.value === null
      ? ''
      : pingMs.value < 180
        ? 'bg-emerald-500 ring-4 ring-emerald-500/20'
        : pingMs.value <= 320
          ? 'bg-amber-500 ring-4 ring-amber-500/20'
          : 'bg-red-500 ring-4 ring-red-500/20'
)
// 机房后缀「HKG · 香港」：查不到对照表就只显示代码本身；无机房信息时不显示后缀
const pingColoText = computed(() => {
  const code = pingColo.value.toUpperCase().trim()
  if (!code) return ''
  const city = COLO_MAP[code]
  return city ? `${code} · ${city}` : code
})

async function measurePing() {
  const t0 = performance.now()
  try {
    const res = await fetch(`/ping?_t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Pragma: 'no-cache' }
    })
    if (!res.ok) throw new Error(`ping http ${res.status}`)
    let data: any = {}
    try {
      data = await res.json()
    } catch {}
    // 计时口径同旧版：performance.now() 起止到响应 JSON 解析完
    pingMs.value = Math.max(1, Math.round(performance.now() - t0))
    pingColo.value = (data && data.colo) || ''
    pingProtocol.value = (data && data.httpProtocol) || ''
    pingError.value = false
  } catch {
    pingError.value = true
    pingMs.value = null
  }
}

// [FIX-14] 自动测（同旧版心跳）：挂载测一次，之后每 45 秒一测；页面隐藏时跳过本轮，
// 回到可见立即补测一次；卸载清 interval 与监听，避免 MPA 切页后残留。
let pingTimer: ReturnType<typeof setInterval> | null = null
function onPingVisibilityChange() {
  if (!document.hidden) measurePing()
}
onMounted(() => {
  measurePing()
  pingTimer = setInterval(() => {
    if (!document.hidden) measurePing()
  }, 45000)
  document.addEventListener('visibilitychange', onPingVisibilityChange)
})
onUnmounted(() => {
  if (pingTimer) clearInterval(pingTimer)
  document.removeEventListener('visibilitychange', onPingVisibilityChange)
})
</script>
