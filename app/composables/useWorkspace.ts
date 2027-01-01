import { computed, inject, provide, ref } from 'vue'
import { weekStart } from '#shared/utils/calendar.js'
import { browserTimeZone } from '#shared/utils/timeZones.js'
import { useCalendar } from '../features/schedule/composables/useCalendar.ts'
import { useSchedule } from '../features/schedule/composables/useSchedule.ts'
import { useDialogs, isEditing, type DialogName } from './useDialogs.ts'

const workspaceKey = Symbol('schedule workspace')

export function provideWorkspace(isManaging: () => boolean) {
  const today = ref(new Date())
  const firstDay = ref(weekStart(today.value))
  const modal = ref<DialogName | null>(null)
  const state = useSchedule(firstDay.value, () => isManaging() || isEditing(modal.value))
  const { schedule, cloudConfigured, canEdit } = state
  const sessions = computed(() => schedule.value.sessions)
  const timeZones = computed(() => schedule.value.timeZones ?? [])
  const browserZoneLabel = computed(() => timeZones.value.find(zone => zone.iana_name === browserTimeZone)?.label ?? browserTimeZone)
  const roomOptions = computed(() => schedule.value.rooms)
  const canManageTeachers = computed(() => cloudConfigured && canEdit.value)

  const calendar = useCalendar({ sessions, firstDay, today, roomOptions })
  const dialogs = useDialogs(modal, state)
  const workspace = {
    state: { ...state, sessions, timeZones, browserZoneLabel, roomOptions, canManageTeachers },
    calendar: { ...calendar, firstDay, today },
    dialogs,
  }
  provide(workspaceKey, workspace)
  return workspace
}

export function useWorkspace() {
  const workspace = inject<ReturnType<typeof provideWorkspace>>(workspaceKey)
  if (!workspace) throw new Error('Schedule workspace is missing')
  return workspace
}
