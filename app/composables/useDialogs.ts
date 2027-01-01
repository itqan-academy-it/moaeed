import { ref, watch, type Ref } from 'vue'
import type { CalendarDay, Session } from '#shared/types/schedule.ts'
import type { useSchedule } from '../features/schedule/composables/useSchedule.ts'

export type ProgressDialog = 'complete' | 'notes' | 'reset-progress'
export type DialogName = ProgressDialog | 'form' | 'details' | 'delete' | 'repeat' | 'examples'
  | 'share-day' | 'delete-day' | 'import' | 'copy-week' | 'settings' | 'teachers' | 'rooms' | 'sign-in'

type DialogState = Pick<ReturnType<typeof useSchedule>, 'canEdit' | 'user' | 'saving' | 'authError' | 'writeError'>
type Timing = { date?: string, start?: string }

const viewerModals: DialogName[] = ['details', 'sign-in', 'share-day']

export function isEditing(kind: DialogName | null) {
  return kind !== null && !viewerModals.includes(kind)
}

export function useDialogs(modal: Ref<DialogName | null>, state: DialogState, canManageTeachers: Readonly<Ref<boolean>>) {
  const { canEdit, user, saving, authError, writeError } = state
  const selectedId = ref<string | null>(null)
  const day = ref<CalendarDay | null>(null)
  const slot = ref<Timing | null>(null)

  function allowed(kind: DialogName) {
    if (kind === 'share-day') return Boolean(user.value)
    if (kind === 'teachers' || kind === 'settings') return canManageTeachers.value
    return canEdit.value || viewerModals.includes(kind)
  }

  function openModal(kind: DialogName) {
    if (saving.value || !allowed(kind)) return
    if (kind === 'sign-in') authError.value = ''
    writeError.value = ''
    modal.value = kind
  }

  function openSessionModal(session: Session, kind: 'details' | 'repeat' = 'details') {
    if (saving.value || !allowed(kind)) return
    selectedId.value = session.id
    openModal(kind)
  }

  function openForm(session: Session | null = null, timing: Timing = {}) {
    if (saving.value || !canEdit.value) return
    selectedId.value = session?.id ?? null
    slot.value = timing
    openModal('form')
  }

  function openDay(kind: 'share-day' | 'delete-day', target: CalendarDay) {
    if (saving.value || !allowed(kind)) return
    day.value = target
    openModal(kind)
  }

  function reset() {
    modal.value = null
    selectedId.value = null
    day.value = null
    slot.value = null
  }

  function closeModal() {
    if (!saving.value) reset()
  }

  watch([canEdit, user, canManageTeachers], () => {
    if (modal.value && !allowed(modal.value)) reset()
  })

  return { modal, selectedId, day, slot, openModal, openSessionModal, openForm, openDay, closeModal }
}
