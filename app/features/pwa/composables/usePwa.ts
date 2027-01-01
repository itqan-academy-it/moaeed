import { onMounted, onUnmounted, ref, shallowRef } from 'vue'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
}

export function usePwa() {
  const online = ref(navigator.onLine)
  const installPrompt = shallowRef<InstallPrompt>()
  const update = shallowRef<ServiceWorker>()
  const applying = ref(false)
  const listeners = new AbortController()
  const { signal } = listeners

  async function install() {
    const prompt = installPrompt.value
    installPrompt.value = undefined
    await prompt?.prompt()
  }

  function applyUpdate() {
    if (!update.value || applying.value) return
    applying.value = true
    update.value.postMessage('ACTIVATE_UPDATE')
  }

  onMounted(async () => {
    window.addEventListener('online', () => { online.value = true }, { signal })
    window.addEventListener('offline', () => { online.value = false }, { signal })
    if (import.meta.dev || !('serviceWorker' in navigator)) return

    window.addEventListener('beforeinstallprompt', event => {
      event.preventDefault()
      installPrompt.value = event as InstallPrompt
    }, { signal })
    window.addEventListener('appinstalled', () => { installPrompt.value = undefined }, { signal })

    const workers = navigator.serviceWorker
    workers.addEventListener('controllerchange', () => {
      update.value = undefined
      // Other tabs may still contain unsaved changes.
      if (applying.value) window.location.reload()
    }, { signal })

    try {
      const registration = await workers.register('/sw.js', { updateViaCache: 'none' })
      if (signal.aborted) return
      function checkWaiting() {
        if (registration.active && registration.waiting) update.value = registration.waiting
      }
      function trackInstall() {
        registration.installing?.addEventListener('statechange', checkWaiting, { signal })
      }
      registration.addEventListener('updatefound', trackInstall, { signal })
      trackInstall()
      checkWaiting()
      const timer = window.setInterval(() => {
        if (online.value && !document.hidden) registration.update().catch(() => {})
      }, 60 * 60 * 1000)
      signal.addEventListener('abort', () => window.clearInterval(timer))
    } catch (error) {
      console.warn('Service worker registration failed', error)
    }
  })

  onUnmounted(() => listeners.abort())
  return { online, installPrompt, install, update, applying, applyUpdate }
}
