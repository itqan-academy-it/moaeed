import type { Schedule } from '#shared/types/schedule.ts'
import type { ApplyChange, RemoteWrite } from '../types.ts'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { demoSessions, predefinedRooms } from '../utils/demoSchedule.ts'
import { errorCode } from '../../../services/supabase.ts'
import { useSupabase } from '../../../composables/useSupabase.ts'
import { loadMessage, writeMessage } from '../utils/errors.ts'
import { readTeacherProfile, type TeacherProfile } from '../../teacher-portal/services/profile.ts'
import { useAuth } from '../../auth/composables/useAuth.ts'
import { readSessionProgress } from '../../sessions/services/progressApi.ts'
import { importSchedule, readSchedule, readScheduleMembership } from '../services/api.ts'
import { localSchedule, storeSchedule, withBrowserTimes } from '../services/localSchedule.ts'

const emptySchedule: Schedule = { rooms: [], sessions: [] }
const refreshIntervalMs = 5 * 60 * 1000

export function useSchedule(firstDay: Date, isEditing: () => boolean) {
  const { client, cloudConfigured, configurationError } = useSupabase()
  const local = localSchedule()
  const schedule = ref<Schedule>(cloudConfigured ? emptySchedule : withBrowserTimes(local ?? {
    rooms: Object.values(predefinedRooms), sessions: demoSessions(firstDay),
  }))
  const storageError = ref(false)
  const auth = useAuth(client, resetAccount)
  const { user, authReady, authBusy } = auth
  const teacherProfile = ref<TeacherProfile | null>(null)
  const profileUnavailable = ref(false)
  let profileVersion = 0

  async function refreshTeacherProfile() {
    const version = ++profileVersion
    if (!client || !user.value) return
    try {
      const profile = await readTeacherProfile(client, user.value.id)
      if (version !== profileVersion) return
      teacherProfile.value = profile
      profileUnavailable.value = false
    } catch {
      if (version !== profileVersion) return
      teacherProfile.value = null
      profileUnavailable.value = true
    }
  }

  const isMember = ref(false)
  const canEdit = computed(() => !cloudConfigured || Boolean(user.value && isMember.value))
  const ready = ref(!cloudConfigured)
  const refreshing = ref(false)
  const saving = ref(false)
  const busy = computed(() => refreshing.value || saving.value)
  const loadError = ref('')
  const writeError = ref('')
  const canImport = computed(() => cloudConfigured && ready.value && canEdit.value && Boolean(local?.rooms.length || local?.sessions.length)
    && !schedule.value.rooms.length && !schedule.value.sessions.length)
  let loadTimer: number | undefined
  let refreshTimer: number | undefined
  let accountVersion = 0

  if (!cloudConfigured) {
    watch(schedule, value => {
      try {
        storeSchedule(value)
        storageError.value = false
      } catch {
        storageError.value = true
      }
    }, { immediate: true })
  }

  function resetAccount() {
    profileVersion++
    teacherProfile.value = null
    profileUnavailable.value = false
    isMember.value = false
    // Never retain another account's progress while loading the next schedule.
    schedule.value = emptySchedule
    ready.value = false
    accountVersion++
    refreshing.value = false
    loadError.value = ''
    writeError.value = ''
    clearTimeout(loadTimer)
    loadTimer = window.setTimeout(refresh, 0)
  }

  async function refresh() {
    if (!client || !authReady.value || refreshing.value) return false
    const version = accountVersion
    refreshing.value = true
    loadError.value = ''

    try {
      const [updated, membership] = await Promise.all([
        readSchedule(client),
        user.value ? readScheduleMembership(client).catch(() => false) : false,
        refreshTeacherProfile(),
      ])
      if (membership && version === accountVersion) {
        const progress = await readSessionProgress(client)
        updated.sessions = updated.sessions.map(session => ({ ...session, ...progress.get(session.id) }))
      }
      if (version !== accountVersion) return false
      schedule.value = updated
      isMember.value = membership
      ready.value = true
      return true
    } catch (error) {
      if (version === accountVersion) {
        loadError.value = loadMessage(error)
        if (errorCode(error) === '42501') {
          isMember.value = false
          schedule.value = emptySchedule
          ready.value = false
        }
      }
      return false
    } finally {
      if (version === accountVersion) refreshing.value = false
    }
  }

  function refreshWhenIdle() {
    if (!busy.value && !authBusy.value && !isEditing()) refresh()
  }

  onMounted(() => {
    if (!client) return
    refreshTimer = window.setInterval(refreshWhenIdle, refreshIntervalMs)
    window.addEventListener('focus', refreshWhenIdle)
    window.addEventListener('online', refreshWhenIdle)
  })

  onUnmounted(() => {
    accountVersion++
    clearTimeout(loadTimer)
    window.clearInterval(refreshTimer)
    window.removeEventListener('focus', refreshWhenIdle)
    window.removeEventListener('online', refreshWhenIdle)
  })

  const applyChange: ApplyChange = async (updateLocal, writeRemote) => {
    if (!cloudConfigured) {
      schedule.value = updateLocal(schedule.value)
      return true
    }
    return saveRemote(writeRemote)
  }

  async function saveRemote(writeRemote: RemoteWrite) {
    const current = schedule.value
    if (!client || !current.roomIds || !ready.value || busy.value || !canEdit.value) return false

    const version = accountVersion
    saving.value = true
    writeError.value = ''
    try {
      await writeRemote(client, { ...current, roomIds: current.roomIds })
      if (version !== accountVersion) return false
      const reloaded = await refresh()
      if (version !== accountVersion) return false
      if (!reloaded) ready.value = false
      return true
    } catch (error) {
      if (version === accountVersion) writeError.value = writeMessage(error)
      return false
    } finally {
      saving.value = false
    }
  }

  function importLocal() {
    return canImport.value && !!local && saveRemote(db => importSchedule(db, withBrowserTimes(local)))
  }

  return {
    teacherProfile, profileUnavailable, refreshTeacherProfile,
    schedule, storageError, cloudConfigured, configurationError, ...auth,
    ready, canEdit, busy, saving, loadError, writeError, canImport, refresh, applyChange, importLocal,
  }
}
