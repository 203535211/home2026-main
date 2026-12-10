import { computed, onMounted, onUnmounted, ref } from 'vue'

export const COLO_MAP: Record<string, string> = {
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

// 模块级共享状态：同页多个组件（如侧边栏 + 概览页）共用一次 /ping 探测与单个定时器
const pingMs = ref<number | null>(null)
const pingError = ref(false)
const pingColo = ref('')
const pingProtocol = ref('')

let activeConsumers = 0
let pingTimer: ReturnType<typeof setInterval> | null = null
let inflightMeasure: Promise<void> | null = null

export async function measureEdgePing(): Promise<void> {
  if (inflightMeasure) return inflightMeasure
  inflightMeasure = (async () => {
    const t0 = performance.now()
    try {
      const res = await fetch(`/ping?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: { Pragma: 'no-cache' }
      })
      if (!res.ok) throw new Error(`ping http ${res.status}`)
      let data: { colo?: string; httpProtocol?: string } = {}
      try {
        data = await res.json()
      } catch {
        /* 非 JSON 时仅保留 RTT */
      }
      pingMs.value = Math.max(1, Math.round(performance.now() - t0))
      pingColo.value = data?.colo || ''
      pingProtocol.value = data?.httpProtocol || ''
      pingError.value = false
    } catch {
      pingError.value = true
      pingMs.value = null
    } finally {
      inflightMeasure = null
    }
  })()
  return inflightMeasure
}

function onVisibilityChange(): void {
  if (!document.hidden) {
    void measureEdgePing()
  }
}

export function useEdgePing() {
  const pingColoText = computed(() => {
    const code = pingColo.value.toUpperCase().trim()
    if (!code) return ''
    const city = COLO_MAP[code]
    return city ? `${code} · ${city}` : code
  })

  onMounted(() => {
    activeConsumers++
    if (activeConsumers === 1) {
      void measureEdgePing()
      pingTimer = setInterval(() => {
        if (!document.hidden) void measureEdgePing()
      }, 45000)
      document.addEventListener('visibilitychange', onVisibilityChange)
    }
  })

  onUnmounted(() => {
    activeConsumers = Math.max(0, activeConsumers - 1)
    if (activeConsumers === 0) {
      if (pingTimer) {
        clearInterval(pingTimer)
        pingTimer = null
      }
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  })

  return {
    pingMs,
    pingError,
    pingColo,
    pingProtocol,
    pingColoText,
    measurePing: measureEdgePing
  }
}
