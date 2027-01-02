import { forgetDevice, readPreferences, saveChannel, type Channel } from '../services/preferences'

export function useNotificationPreferences(endpoint: Ref<string>) {
  const client = useCloudClient()
  const { saving, authBusy } = useWorkspace().state
  const settings = ref<Awaited<ReturnType<typeof readPreferences>>>()
  const loading = ref(false)
  const busy = computed(() => loading.value || saving.value || authBusy.value)
  const error = ref('')

  async function refresh() {
    if (busy.value) return
    loading.value = true
    error.value = ''
    try {
      settings.value = await readPreferences(client, endpoint.value)
    } catch {
      settings.value = undefined
      error.value = 'تعذّر تحميل إعدادات الإشعارات.'
    } finally {
      loading.value = false
    }
  }

  async function update(action: () => Promise<void>) {
    if (busy.value) return
    saving.value = true
    try {
      await action()
    } catch {
      error.value = 'تعذّر حفظ التغيير. تحقّق من الاتصال وحاول مرة أخرى.'
      return
    } finally {
      saving.value = false
    }
    await refresh()
  }

  function setChannel(channel: Channel, enabled: boolean) {
    return update(() => saveChannel(client, channel, enabled))
  }

  function removeDevice(id: string) {
    return update(() => forgetDevice(client, id))
  }

  return { settings, busy, error, refresh, setChannel, removeDevice }
}
