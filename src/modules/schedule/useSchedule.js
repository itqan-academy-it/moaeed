import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { demoSessions, predefinedRooms } from '../../shared/calendar.js'
import { cloudConfigured, supabase } from '../../shared/supabase.js'
import { useAuth } from '../auth/useAuth.js'
import { readSessionProgress } from '../sessions/progressApi.js'
import { importSchedule, readSchedule, readScheduleMembership } from './api.js'
import { localSchedule, storeSchedule, withBrowserTimes } from './localSchedule.js'

const emptySchedule = { rooms: [], sessions: [] }
const refreshIntervalMs = 5 * 60 * 1000

function loadMessage(error) {
  if (error.code === 'UTC_MIGRATION') return 'طبّق تحديث مواعيد UTC والمناطق الزمنية في Supabase لعرض الجدول.'
  if (error.code === '42501') return 'تعذّر فتح الجدول العام. تحقّق من صلاحيات القراءة في Supabase.'
  if (error.code === 'PGRST202') return 'أكمل إعداد قاعدة بيانات جدول أكاديمية إتقان في Supabase.'
  return 'تعذّر تحميل الجدول المشترك. حاول التحديث مرة أخرى.'
}

function writeMessage(error) {
  if (error.code === 'PROGRESS_CHANGED') return 'تغيّرت حالة الحلقة أو ملاحظاتها. انسخ أي نص تريد الاحتفاظ به، ثم أغلق النافذة وحدّث الجدول.'
  if (error.code === '40001') return 'تغيّر الجدول. راجع حلقات الأسبوع قبل تأكيد النسخ مرة أخرى.'
  if (error.code === 'P0001') return 'يجب أن يكون الجدول المشترك فارغًا لاستيراد البيانات المحلية.'
  if (error.code === '23505') return 'يوجد سجل بهذا الاسم بالفعل.'
  if (error.code === '23503' || error.code === 'PGRST116') return 'تغيّر هذا السجل. حدّث الجدول وحاول مرة أخرى.'
  if (error.code === '42501') return 'هذا الحساب لا يملك صلاحية حفظ التغييرات.'
  return 'تعذّر حفظ التغييرات في الجدول المشترك. حاول مرة أخرى.'
}

export function useSchedule(firstDay, isEditing) {
  const local = localSchedule()
  const schedule = ref(cloudConfigured ? emptySchedule : withBrowserTimes(local ?? {
    rooms: Object.values(predefinedRooms), sessions: demoSessions(firstDay),
  }))
  const storageError = ref(false)
  const configurationError = cloudConfigured && !supabase
  const { user, authReady, authBusy, authError, signIn, signOut } = useAuth(resetAccount)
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
    accountVersion++
    refreshing.value = false
    loadError.value = ''
    writeError.value = ''
    clearTimeout(loadTimer)
    loadTimer = window.setTimeout(refresh, 0)
  }

  async function refresh() {
    if (!supabase || !authReady.value || refreshing.value) return false
    const version = accountVersion
    refreshing.value = true
    loadError.value = ''

    try {
      const [updated, membership] = await Promise.all([
        readSchedule(),
        user.value ? readScheduleMembership().catch(() => false) : false,
      ])
      if (membership && version === accountVersion) {
        const progress = await readSessionProgress()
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
        if (error.code === '42501') {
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
    if (!supabase) return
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
      await writeRemote(schedule.value)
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
    return canImport.value && applyChange(null, () => importSchedule(withBrowserTimes(local)))
  }

  return {
    schedule, storageError, cloudConfigured, configurationError, user, authBusy, authError,
    ready, canEdit, busy, saving, loadError, writeError, canImport, signIn, signOut, refresh, applyChange, importLocal,
  }
}
