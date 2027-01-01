<script setup lang="ts">
import type { DialogName } from '../composables/useDialogs.ts'
import { provideWorkspace } from '../composables/useWorkspace.ts'
import CopyWeekDialog from '../features/schedule/components/CopyWeekDialog.vue'
import ImportDialog from '../features/schedule/components/ImportDialog.vue'
import SessionDialog from '../features/sessions/components/SessionDialog.vue'
import ClearSessionsDialog from '../features/sessions/components/ClearSessionsDialog.vue'
import ShareDayDialog from '../features/sharing/components/ShareDayDialog.vue'
import PwaNotice from '~/features/pwa/components/PwaNotice.vue'
import { accessRedirect } from '~/features/auth/access'

const router = useRouter()
const route = router.currentRoute
const { state, dialogs } = provideWorkspace(() => route.value.path.toLowerCase().startsWith('/dashboard/'))
const { configurationError, cloudConfigured, ready, loadError, user, canEdit, saving } = state
const access = useAccess()

// The first client navigation runs before the Supabase session is restored.
watchEffect(() => {
  if (configurationError) access.value = 'unavailable'
  else if (!cloudConfigured) access.value = 'local'
  else if (!ready.value) access.value = loadError.value ? 'unavailable' : 'pending'
  else if (!user.value) access.value = 'guest'
  else access.value = canEdit.value ? 'editor' : 'viewer'
})

watch([access, saving], () => {
  const target = accessRedirect(route.value.path, access.value, route.value.query.redirect)
  if (target && !saving.value) void router.replace(target)
}, { immediate: true })

onUnmounted(router.beforeEach(() => !saving.value))
watch(() => route.value.path, () => {
  dialogs.closeModal()
  state.writeError.value = ''
  state.authError.value = ''
})

const { modal } = dialogs
const sessionViews: DialogName[] = ['details', 'form', 'repeat', 'complete', 'notes', 'reset-progress', 'delete']
</script>

<template>
  <PwaNotice />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>

  <SessionDialog v-if="modal && sessionViews.includes(modal)" />
  <ClearSessionsDialog v-else-if="modal === 'delete-day' || modal === 'examples'" />
  <CopyWeekDialog v-else-if="modal === 'copy-week'" />
  <ImportDialog v-else-if="modal === 'import'" />
  <ShareDayDialog v-else-if="modal === 'share-day'" />
</template>
