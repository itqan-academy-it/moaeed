import { computed, ref, watch } from 'vue'
import { readTeachers } from './api.js'

export function useTeachers({ sessions, user, canManageTeachers, active, refresh }) {
  const teachers = ref([])
  const teachersLoading = ref(false)
  const teachersError = ref('')
  const zoneUsage = computed(() => {
    const assigned = new Set(sessions.value.map(session => session.teacherId))
    const usage = new Map()
    for (const teacher of teachers.value) {
      if (assigned.has(teacher.id)) usage.set(teacher.time_zone, 'sessions')
      else if (!usage.has(teacher.time_zone)) usage.set(teacher.time_zone, 'teachers')
    }
    return usage
  })
  let teacherLoadVersion = 0

  watch([active, canManageTeachers, user], ([visible, allowed, account], [, , previousAccount]) => {
    if (!allowed || account?.id !== previousAccount?.id) {
      teacherLoadVersion++
      teachers.value = []
      teachersLoading.value = false
      teachersError.value = ''
    }
    if (allowed && visible) refreshTeachers()
  })

  async function refreshTeachers() {
    if (!canManageTeachers.value) return
    const version = ++teacherLoadVersion
    teachersLoading.value = true
    teachersError.value = ''
    try {
      const directory = await readTeachers()
      if (version === teacherLoadVersion) teachers.value = directory
    } catch {
      if (version === teacherLoadVersion) teachersError.value = 'تعذّر تحميل قائمة المعلّمين.'
    } finally {
      if (version === teacherLoadVersion) teachersLoading.value = false
    }
  }

  async function refreshAfterTeacherChange(scheduleChanged) {
    await Promise.all([refreshTeachers(), scheduleChanged ? refresh() : null])
  }

  return { teachers, teachersLoading, teachersError, zoneUsage, refreshTeachers, refreshAfterTeacherChange }
}
