import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { demoSessions, predefinedRooms } from '../../shared/calendar.js'
import { errorCode, useSupabase } from '../../shared/supabase.ts'
import { loadMessage, writeMessage } from './errors.ts'
import { useAuth } from '../auth/useAuth.ts'
import { readSessionProgress } from '../sessions/progressApi.ts'
import { importSchedule, readSchedule, readScheduleMembership } from './api.ts'
import { localSchedule, storeSchedule, withBrowserTimes } from './localSchedule.js'

const emptySchedule = { rooms: [], sessions: [] }
const refreshIntervalMs = 5 * 60 * 1000

export function useSchedule(firstDay, isEditing) {
  const { client, cloudConfigured, configurationError } = useSupabase()
  const local = localSchedule()
  const schedule = ref(cloudConfigured ? emptySchedule : withBrowserTimes(local ?? {
    rooms: Object.values(predefinedRooms), sessions: demoSessions(firstDay),
  }))
  const storageError = ref(false)
  const { user, authReady, authBusy, authError, signIn, signOut } = useAuth(client, resetAccount)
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
  let loadTimer
  let refreshTimer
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
  })

  onUnmounted(() => {
    accountVersion++
    clearTimeout(loadTimer)
    window.clearInterval(refreshTimer)
    window.removeEventListener('focus', refreshWhenIdle)
  })

  async function applyChange(updateLocal, writeRemote) {
    if (!cloudConfigured) {
      schedule.value = updateLocal(schedule.value)
      return true
    }
    if (!ready.value || busy.value || !canEdit.value) return false

    const version = accountVersion
    saving.value = true
    writeError.value = ''
    try {
      await writeRemote(client, schedule.value)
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
    return canImport.value && applyChange(null, db => importSchedule(db, withBrowserTimes(local)))
  }

  return {
    schedule, storageError, cloudConfigured, configurationError, user, authBusy, authError,
    ready, canEdit, busy, saving, loadError, writeError, canImport, signIn, signOut, refresh, applyChange, importLocal,
  }
}
