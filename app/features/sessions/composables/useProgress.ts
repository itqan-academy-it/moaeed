import type { Ref } from 'vue'
import type { DialogName, ProgressDialog } from '../../../composables/useDialogs.ts'
import type { Session } from '#shared/types/schedule.ts'
import type { ScheduleControls } from '../../schedule/types.ts'
import { ref } from 'vue'
import { writeSessionProgress } from '../services/progressApi.ts'

type ProgressOptions = ScheduleControls & {
  selected: Readonly<Ref<Session | undefined>>
  modal: Ref<DialogName | null>
  openModal: (kind: DialogName) => void
  closeModal: () => void
}

export function useProgress({
  selected, busy, ready, canEdit, applyChange, modal, openModal, closeModal,
}: ProgressOptions) {
  const progressNotes = ref('')
  const progressNotice = ref('')

  function openProgress(kind: ProgressDialog) {
    if (!selected.value) return
    progressNotes.value = selected.value.notes ?? ''
    progressNotice.value = ''
    openModal(kind)
  }

  async function saveProgress() {
    if (!selected.value || busy.value || !ready.value || !canEdit.value) return
    const session = selected.value
    const reset = modal.value === 'reset-progress'
    const complete = modal.value === 'complete'
    const progress = {
      completed: !reset && (complete || Boolean(session.completed)),
      notes: reset ? '' : progressNotes.value.trim(),
    }
    const saved = await applyChange(
      state => ({
        ...state, sessions: state.sessions.map(item => item.id === session.id ? { ...item, ...progress } : item),
      }),
      client => writeSessionProgress(client, session, progress),
    )
    if (!saved || !selected.value) return
    if (!ready.value) return closeModal()
    progressNotice.value = reset ? 'تمت إعادة ضبط الحلقة.' : complete ? 'تم تسجيل اكتمال الحلقة.' : 'تم حفظ الملاحظات.'
    openModal('details')
  }

  return { progressNotes, progressNotice, openProgress, saveProgress }
}
