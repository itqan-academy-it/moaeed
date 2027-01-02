import { accessRedirect } from '~/features/auth/access'
import type { provideWorkspace } from './useWorkspace'

export function useWorkspaceNavigation(workspace: ReturnType<typeof provideWorkspace>) {
  const router = useRouter()
  const route = router.currentRoute
  const { state, dialogs } = workspace
  const { configurationError, cloudConfigured, ready, loadError, user, canEdit, saving } = state
  const access = useAccess()
  const linkedTeacher = useTeacherAccess()

  // The first client navigation runs before the Supabase session is restored.
  watchEffect(() => {
    linkedTeacher.value = Boolean(ready.value && user.value && state.teacherProfile.value)
    if (configurationError) access.value = 'unavailable'
    else if (!cloudConfigured) access.value = 'local'
    else if (!ready.value) access.value = loadError.value ? 'unavailable' : 'pending'
    else if (!user.value) access.value = 'guest'
    else access.value = canEdit.value ? 'editor' : 'viewer'
  })

  watch([access, saving, linkedTeacher], () => {
    const target = accessRedirect(route.value.path, access.value, route.value.query.redirect, linkedTeacher.value)
    if (target && !saving.value) void router.replace(target)
  }, { immediate: true })

  onUnmounted(router.beforeEach(() => !saving.value))
  watch(() => route.value.path, () => {
    dialogs.closeModal()
    state.writeError.value = ''
    state.authError.value = ''
  })
}
