import { watch, type Ref } from 'vue'
import { useNavStore } from '@/stores/nav'

/**
 * MPA 缓存先行同步守卫：当后台页面以本地缓存先行挂载，随后 store.load() 从服务端
 * 拉回更新版本的配置时，若用户尚未改动表单，自动用最新数据刷新表单，避免旧缓存覆盖云端。
 */
export function useNavFormSync<T>(
  form: Ref<T>,
  readFromStore: () => T,
  options: { extraRefs?: Ref<any>[]; onSync?: () => void } = {}
) {
  const store = useNavStore()
  let syncing = false
  let dirty = false

  function syncFromStore() {
    syncing = true
    form.value = readFromStore()
    options.onSync?.()
    dirty = false
    syncing = false
  }

  watch(
    [form, ...(options.extraRefs || [])],
    () => {
      if (!syncing) dirty = true
    },
    { deep: true, flush: 'sync' }
  )

  watch(
    () => [store.updatedAt, store.synced] as const,
    () => {
      if (!dirty) syncFromStore()
    }
  )

  return {
    markClean: () => {
      dirty = false
    }
  }
}
