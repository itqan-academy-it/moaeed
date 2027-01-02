import { useNotificationPreferences } from './useNotificationPreferences'
import { registerPush, removePush } from '../services/push'

export function useDevicePush() {
  const client = useCloudClient()
  const key = useRuntimeConfig().public.vapidPublicKey.trim()
  const configured = /^[A-Za-z0-9_-]{87}$/.test(key)
  const supported = window.isSecureContext && 'Notification' in window &&
    'serviceWorker' in navigator && 'PushManager' in window
  const permission = ref<NotificationPermission>(supported ? Notification.permission : 'default')
  const endpoint = ref('')
  const preferences = useNotificationPreferences(endpoint)
  const enabled = computed(() => !!preferences.settings.value?.current_device)
  const checking = ref(false)
  const error = ref('')
  const { saving, user } = useWorkspace().state
  const busy = computed(() => checking.value || preferences.busy.value)
  let registration: ServiceWorkerRegistration | undefined
  let disposed = false
  const account = user.value?.id

  async function refresh() {
    if (busy.value) return
    checking.value = true
    error.value = ''
    endpoint.value = ''
    try {
      if (!supported) return
      permission.value = Notification.permission
      registration = await navigator.serviceWorker.getRegistration()
      if (!registration?.active) {
        error.value = 'انتظر اكتمال تثبيت التطبيق ثم أعد المحاولة.'
        return
      }
      const subscription = await registration.pushManager.getSubscription()
      endpoint.value = subscription?.endpoint ?? ''
    } catch {
      error.value = 'تعذّر التحقّق من حالة الإشعارات على هذا الجهاز.'
    } finally {
      await preferences.refresh()
      checking.value = false
    }
  }

  async function toggle() {
    if (busy.value || !registration || !account || !preferences.settings.value) return
    saving.value = true
    error.value = ''
    try {
      if (!enabled.value) {
        permission.value = await Notification.requestPermission()
        if (permission.value !== 'granted') return
      }
      if (disposed || user.value?.id !== account) return
      const manager = registration.pushManager
      const previous = await manager.getSubscription()
      if (enabled.value) {
        if (previous) await removePush(client, previous)
        endpoint.value = ''
        return
      }
      // An existing unregistered endpoint can belong to an earlier account on a shared device.
      if (previous) await previous.unsubscribe()
      const subscription = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
      try {
        if (disposed || user.value?.id !== account) throw new Error('Account changed')
        await registerPush(client, subscription)
        endpoint.value = subscription.endpoint
      } catch (failure) {
        await subscription.unsubscribe()
        throw failure
      }
    } catch {
      error.value = 'تعذّر تحديث إشعارات هذا الجهاز. تحقّق من الاتصال وإعدادات المتصفح ثم أعد المحاولة.'
    } finally {
      saving.value = false
      if (!disposed) await preferences.refresh()
    }
  }

  onMounted(() => {
    // The portal can mount before the initial sign-in has finished.
    if (busy.value) {
      watch(busy, () => { void refresh() }, { once: true })
    } else {
      void refresh()
    }
    window.addEventListener('focus', refresh)
    if (supported) navigator.serviceWorker.addEventListener('controllerchange', refresh)
  })
  onUnmounted(() => {
    disposed = true
    window.removeEventListener('focus', refresh)
    if (supported) navigator.serviceWorker.removeEventListener('controllerchange', refresh)
  })
  return { preferences, configured, supported, permission, busy, error, enabled, refresh, toggle }
}
