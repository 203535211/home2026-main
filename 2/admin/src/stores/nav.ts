import { defineStore } from 'pinia'
import { api } from '../lib/api'
import { DEFAULT_DATA } from '../constants/presets'
import { useUiStore } from './ui'
import { useAuthStore } from './auth'

const clone = (o) => JSON.parse(JSON.stringify(o))

// [MPA] 整表缓存（缓存先行）：把最近一次从服务器确认过的整表 data + updatedAt 存一份完整副本，
// 供多页整页跳转/刷新时首屏立即渲染（原 wuming_cached_* 是给前台用的分段缓存，拼不回整表，
// 且缺 categories/sites/settings 等段，不能用作后台首屏数据源，故另设此键，只增不改旧键）。
// 语义边界：缓存只用于「展示」；保存仍以服务器 updatedAt 为准（见 saveAll 的同步守卫）。
const NAVDOC_CACHE_KEY = 'wuming_cached_navdoc'
function readNavDocCache() {
  try {
    const raw = localStorage.getItem(NAVDOC_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') return null
    return { data: parsed.data, updatedAt: parsed.updatedAt || '' }
  } catch { return null }
}
function writeNavDocCache(data, updatedAt) {
  try {
    localStorage.setItem(NAVDOC_CACHE_KEY, JSON.stringify({ data: clone(data), updatedAt: updatedAt || '', at: new Date().toISOString() }))
  } catch { /* 缓存写失败不影响主流程 */ }
}

// [FIX-9] 存储状态缓存：把最近一次从服务端确认过的存储诊断（模式/可用存储/主存/KV 绑定等）
// 存一份，供多页整页跳转时 store 初始化先行填充——顶栏胶囊与侧边栏首屏即按上次状态显示，
// 不再先挂「本地模式」等报告回来。语义边界：只影响显示默认值，服务端新报告一到即覆盖；
// 不参与任何写路径、乐观锁与登录守卫判断。
const STORAGE_STATE_CACHE_KEY = 'wuming_storage_state'
function readStorageStateCache() {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_CACHE_KEY)
    if (!raw) return null
    const p = JSON.parse(raw)
    if (!p || typeof p !== 'object') return null
    if (!['kv', 'd1', 'dual'].includes(p.storageMode)) return null
    return {
      kvBound: !!p.kvBound,
      bindingName: typeof p.bindingName === 'string' ? p.bindingName : '',
      storageMode: p.storageMode,
      dualPhase: typeof p.dualPhase === 'string' ? p.dualPhase : '',
      primaryDriver: typeof p.primaryDriver === 'string' ? p.primaryDriver : '',
      kvBindingName: typeof p.kvBindingName === 'string' ? p.kvBindingName : '',
      d1BindingName: typeof p.d1BindingName === 'string' ? p.d1BindingName : '',
      seedState: typeof p.seedState === 'string' ? p.seedState : '',
      syncPending: !!p.syncPending,
      availableStores: Array.isArray(p.availableStores) ? p.availableStores.filter((x) => x === 'kv' || x === 'd1') : [],
      primary: typeof p.primary === 'string' ? p.primary : '',
      primarySource: typeof p.primarySource === 'string' ? p.primarySource : '',
      primaryOverride: typeof p.primaryOverride === 'string' ? p.primaryOverride : '',
      overrideIgnored: !!p.overrideIgnored,
      dualWrite: !!p.dualWrite
    }
  } catch { return null }
}
function writeStorageStateCache(s) {
  try {
    localStorage.setItem(STORAGE_STATE_CACHE_KEY, JSON.stringify({
      kvBound: !!s.kvBound, bindingName: s.bindingName || '',
      storageMode: s.storageMode || '', dualPhase: s.dualPhase || '',
      primaryDriver: s.primaryDriver || '', kvBindingName: s.kvBindingName || '',
      d1BindingName: s.d1BindingName || '', seedState: s.seedState || '',
      syncPending: !!s.syncPending,
      availableStores: Array.isArray(s.availableStores) ? [...s.availableStores] : [],
      primary: s.primary || '', primarySource: s.primarySource || '',
      primaryOverride: s.primaryOverride || '', overrideIgnored: !!s.overrideIgnored,
      dualWrite: !!s.dualWrite,
      at: new Date().toISOString()
    }))
  } catch { /* 缓存写失败不影响主流程 */ }
}

// 与旧后台一致的整表补齐：缺失段用 DEFAULT_DATA 补齐，其余原样保留（含未知字段透传）
function mergeWithDefaults(raw) {
  const d = { ...clone(DEFAULT_DATA), ...(raw || {}) }
  for (const k of Object.keys(DEFAULT_DATA)) if (d[k] === undefined || d[k] === null) d[k] = clone(DEFAULT_DATA[k])
  return d
}

// 保存成功后复刻旧后台的本地缓存副作用（见 PLAN 1.4 / 风险 5.4）
function writeLocalCache(d) {
  try {
    if (d.settings?.siteTitle) localStorage.setItem('wuming_web_title', d.settings.siteTitle)
    if (d.settings?.favicon) localStorage.setItem('wuming_custom_favicon', d.settings.favicon)
    if (d.settings?.enableLoadingScreen !== undefined) localStorage.setItem('wuming_loading_screen_enabled', d.settings.enableLoadingScreen ? '1' : '0')
    if (d.webTitle) localStorage.setItem('wuming_web_title', d.webTitle)
    if (d.favicon) localStorage.setItem('wuming_custom_favicon', d.favicon)
    if (d.motto) localStorage.setItem('wuming_cached_motto', JSON.stringify(d.motto))
    if (d.footer) localStorage.setItem('wuming_cached_footer', JSON.stringify(d.footer))
    if (d.links) localStorage.setItem('wuming_cached_links', JSON.stringify(d.links))
    if (d.socials) localStorage.setItem('wuming_cached_socials', JSON.stringify(d.socials))
    if (d.wallpaper) localStorage.setItem('wuming_cached_wallpaper', JSON.stringify(d.wallpaper))
    if (d.player) localStorage.setItem('wuming_cached_player', JSON.stringify(d.player))
    if (d.announcement) localStorage.setItem('wuming_cached_announcement', JSON.stringify(d.announcement))
    if (d.customCss !== undefined) localStorage.setItem('wuming_custom_css', d.customCss)
    if (d.customJs !== undefined) localStorage.setItem('wuming_custom_js', d.customJs)
  } catch { /* 缓存写失败不影响保存结果 */ }
}

export function recordSnapshot(data, label) {
  try {
    const raw = localStorage.getItem('wuming_config_snapshots')
    const list = raw ? JSON.parse(raw) : []
    list.unshift({ at: new Date().toISOString(), label: label || '保存', data: clone(data) })
    localStorage.setItem('wuming_config_snapshots', JSON.stringify(list.slice(0, 5)))
  } catch { /* 快照失败不影响主流程 */ }
}
export function readSnapshots() {
  try { return JSON.parse(localStorage.getItem('wuming_config_snapshots') || '[]') } catch { return [] }
}

export const useNavStore = defineStore('nav', {
  state: () => {
    // [MPA] 缓存先行：store 初始化即读整表缓存填充首屏（无缓存时与原行为一致，用 DEFAULT_DATA）
    const cached = readNavDocCache()
    // [FIX-9] 存储状态缓存先行：首屏胶囊/侧边栏先按上次确认过的存储状态显示（无缓存时与原行为一致）
    const cachedStorage = readStorageStateCache()
    return {
    data: cached ? mergeWithDefaults(cached.data) : clone(DEFAULT_DATA),
    updatedAt: cached ? cached.updatedAt : '',
    loaded: false,
    // [MPA] synced = 本页已向服务器校准过；displayReady = 已有可展示数据（缓存或网络）；
    // fromCache = 首屏数据来自本地缓存（load 时据此判断是否可跳过 data 覆盖）
    synced: false,
    displayReady: !!cached,
    fromCache: !!cached,
    loading: false,
    saving: false,
    kvBound: cachedStorage ? cachedStorage.kvBound : false,
    source: '',
    bindingName: cachedStorage ? cachedStorage.bindingName : '',
    envKeys: [],
    // [DUAL] 双兼容存储（KV/D1）诊断字段，来自带 token 的 GET /api/nav 同层展开字段；
    // 旧后端不返回这些字段时保持以下默认值，前端优雅降级为只显示原有 KV 信息。
    storageMode: cachedStorage ? cachedStorage.storageMode : '', // 'kv' | 'd1' | 'dual'，空 = 后端未提供（旧后端）
    dualPhase: cachedStorage ? cachedStorage.dualPhase : '', // 仅 dual：'seeding' | 'd1_primary'
    primaryDriver: cachedStorage ? cachedStorage.primaryDriver : '', // 'kv' | 'd1'
    kvBindingName: cachedStorage ? cachedStorage.kvBindingName : '', // 命中的 KV 绑定名（新字段；旧后端回退用 bindingName）
    d1BindingName: cachedStorage ? cachedStorage.d1BindingName : '', // 命中的 D1 绑定名（[FIX-9] 只认 'DB'），未绑为 ''
    seedState: cachedStorage ? cachedStorage.seedState : '', // 播种状态，如 'verified' | 'pending' | 'failed' | 'empty_source' | 'not_applicable'
    syncPending: cachedStorage ? cachedStorage.syncPending : false, // dual 下副存是否有待同步数据
    // [FIX-4] 顶栏 D1/KV 胶囊开关字段（后端 set_primary / 诊断新增）；旧后端不返回时保持默认值，
    // AppHeader 据 storageMode 为空自动降级为纯状态胶囊（无分段开关）。
    availableStores: cachedStorage ? cachedStorage.availableStores : [], // 可用存储，如 ['kv','d1']；空 = 后端未提供（旧后端，前端按 storageMode 推导）
    primary: cachedStorage ? cachedStorage.primary : '', // 实际主存 'kv' | 'd1'（与 primaryDriver 同值，新字段名）
    primarySource: cachedStorage ? cachedStorage.primarySource : '', // 主存来源：'override'（手动切换）| 'seed-gate'（自动）| 'single'
    primaryOverride: cachedStorage ? cachedStorage.primaryOverride : '', // 管理员手动指定的主存 'kv' | 'd1'，空 = 未指定
    overrideIgnored: cachedStorage ? cachedStorage.overrideIgnored : false, // override 存在但被忽略（目标未绑定/未就绪）
    dualWrite: cachedStorage ? cachedStorage.dualWrite : false, // 是否双写（dual 模式）
    switchingPrimary: false // 胶囊切换进行中（loading 态）
    }
  },
  actions: {
    async load() {
      this.loading = true
      try {
        const { json } = await api.getNav()
        if (json && json.data) {
          const serverUpdatedAt = json.data.updatedAt || ''
          // [MPA] 缓存先行校准：首屏来自缓存且与云端同版本（updatedAt 相同）时，不覆盖 data
          // （期间可能已有用户编辑，云端内容与缓存底版一致，覆盖只会误伤编辑）；
          // 版本不同或无缓存时与原行为一致，整表以云端为准。
          const sameVersion = this.fromCache && !this.synced && !!serverUpdatedAt && serverUpdatedAt === this.updatedAt
          if (!sameVersion) {
            this.data = mergeWithDefaults(json.data)
            this.updatedAt = serverUpdatedAt
          }
          writeNavDocCache(this.data, this.updatedAt)
          this.displayReady = true
          this.synced = true
        }
        if (json) {
          this.kvBound = !!json.kvBound; this.source = json.source || ''
          if (json.bindingName !== undefined) this.bindingName = json.bindingName || ''
          if (json.envKeys) this.envKeys = json.envKeys
          this.applyStorageDiag(json) // [DUAL]
        }
        this.loaded = true
        return true
      } catch (e) {
        // [MPA] 有缓存可展示时后台校准失败不打扰用户（页面已渲染），无缓存时维持原报错
        if (!this.displayReady) useUiStore().toast('加载配置失败: ' + e.message, 'error')
        return false
      } finally { this.loading = false }
    },
    // [DUAL] 把 GET/POST 响应里的双兼容存储诊断字段写入 state；字段缺失（旧后端）时不覆盖已有值、不报错
    applyStorageDiag(json) {
      if (!json) return
      if (json.storageMode !== undefined) this.storageMode = json.storageMode || ''
      if (json.dualPhase !== undefined) this.dualPhase = json.dualPhase || ''
      if (json.primaryDriver !== undefined) this.primaryDriver = json.primaryDriver || ''
      if (json.kvBindingName !== undefined) this.kvBindingName = json.kvBindingName || ''
      if (json.d1BindingName !== undefined) this.d1BindingName = json.d1BindingName || ''
      if (json.seedState !== undefined) this.seedState = json.seedState || ''
      if (json.syncPending !== undefined) this.syncPending = !!json.syncPending
      // [FIX-4] 新字段同守卫：缺失不覆盖、不报错
      if (json.availableStores !== undefined) this.availableStores = Array.isArray(json.availableStores) ? json.availableStores : []
      if (json.primary !== undefined) this.primary = json.primary || ''
      if (json.primarySource !== undefined) this.primarySource = json.primarySource || ''
      if (json.primaryOverride !== undefined) this.primaryOverride = json.primaryOverride || ''
      if (json.overrideIgnored !== undefined) this.overrideIgnored = !!json.overrideIgnored
      if (json.dualWrite !== undefined) this.dualWrite = !!json.dualWrite
      this.persistStorageState() // [FIX-9] 服务端确认后同步刷新本地缓存（load/saveAll/setPrimary 都经此）
    },
    // [FIX-9] 把当前已确认的存储状态写入 localStorage，供下一页 store 初始化先行填充显示
    persistStorageState() {
      writeStorageStateCache(this.$state)
    },
    // [FIX-4] 顶栏胶囊切换主存：POST {action:'set_primary', primary}；成功刷新诊断字段，
    // 失败用 Toast 报后端给出的明确原因（未播种/未绑定/校验不一致等），状态保持不变。
    async setPrimary(target) {
      if (this.switchingPrimary) return false
      if ((this.primary || this.primaryDriver) === target && this.primarySource === 'override') return true
      this.switchingPrimary = true
      const ui = useUiStore()
      try {
        const { json, sessionExpired } = await api.postNav({ action: 'set_primary', primary: target })
        if (sessionExpired) return false // [FIX-15] 401 已在 api 层清 token 并跳登录页，此处静默不叠 toast
        if (json) this.applyStorageDiag(json)
        if (json && json.source) this.source = json.source // 诊断弹窗「数据来源」跟随新主存
        if (json && json.success) {
          ui.toast(`已切换为 ${target === 'd1' ? 'D1' : 'KV'} 主存储`, 'success')
          return true
        }
        ui.toast((json && (json.message || json.error)) || '主存储切换失败', 'error')
        return false
      } catch (e) {
        ui.toast('主存储切换失败: ' + e.message, 'error')
        return false
      } finally { this.switchingPrimary = false }
    },
    // 整表保存：body = currentData + baseUpdatedAt（仅多的这一个字段，服务端原生支持）
    async saveAll(feedbackMsg = '保存成功') {
      if (this.saving) return false
      // [MPA] 乐观锁守卫（缓存先行新增）：本页尚未向服务器校准过时，先拉一次最新数据对齐。
      // 若云端版本已变化，load() 已按云端整表覆盖本地（与 SPA 首屏加载语义一致），此时中止
      // 本次保存并提示确认——保证不会拿过期缓存的 baseUpdatedAt 去整表覆盖云端新数据；
      // 版本一致则照常保存（用户在缓存底版上的编辑是安全的）。已校准的页面不走此分支，流程不变。
      if (!this.synced) {
        const beforeUpdatedAt = this.updatedAt
        const okLoad = await this.load()
        if (!okLoad) {
          useUiStore().toast('保存前同步云端数据失败，请检查网络后重试', 'error')
          return false
        }
        if (this.updatedAt !== beforeUpdatedAt) {
          useUiStore().toast('云端数据已更新，已加载最新版本，请确认内容后再保存', 'error')
          return false
        }
      }
      this.saving = true
      const ui = useUiStore()
      try {
        const body = { ...clone(this.data), baseUpdatedAt: this.updatedAt || undefined }
        if (!body.baseUpdatedAt) delete body.baseUpdatedAt
        const { status, json, sessionExpired } = await api.postNav(body)
        if (sessionExpired) return false // [FIX-15] 401 已在 api 层清 token 并跳登录页，此处静默不叠 toast
        if (status === 409 || (json && json.conflict)) {
          ui.toast('保存冲突：云端数据已被其他页面修改（当前云端版本 ' + (json?.currentUpdatedAt || '未知') + '）。请刷新页面加载最新数据后再保存，避免覆盖。', 'error')
          return false
        }
        if (json && json.success) {
          if (json.updatedAt) this.updatedAt = json.updatedAt
          this.kvBound = !!json.kvBound; if (json.bindingName) this.bindingName = json.bindingName
          this.applyStorageDiag(json) // [DUAL] POST 响应若带存储诊断字段则顺带刷新
          writeLocalCache(this.data)
          writeNavDocCache(this.data, this.updatedAt) // [MPA] 保存成功同步刷新整表缓存，下一页首屏即新数据
          recordSnapshot(this.data, feedbackMsg)
          ui.toast(feedbackMsg, 'success')
          return true
        }
        ui.toast((json && json.message) || '保存失败', 'error')
        if (json && json.kvBound === false) { this.kvBound = false; this.persistStorageState() }
        return false
      } catch (e) {
        ui.toast('同步网络错误: ' + e.message, 'error')
        return false
      } finally { this.saving = false }
    },
    // 安全修改并保存：失败且未在 load 中刷新为云端新版本时自动回滚内存改动，避免污染界面状态
    async saveWith(mutator: (data: any) => any, feedbackMsg = '保存成功') {
      if (this.saving) return false
      const prevData = clone(this.data)
      const prevUpdatedAt = this.updatedAt
      const next = mutator(this.data)
      if (next && typeof next === 'object') this.data = next
      const ok = await this.saveAll(feedbackMsg)
      if (!ok && this.updatedAt === prevUpdatedAt) {
        this.data = prevData
      }
      return ok
    },
    async refreshDiag() {
      const auth = useAuthStore()
      await auth.check(true) // [FIX-7] 诊断「重新探测」强制验活，不吃会话内已验活标记
      await this.load()
    }
  }
})
