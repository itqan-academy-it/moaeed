import { ref } from 'vue'
import { writeSessionProgress } from './progressApi.js'

export function useProgress({ selected, busy, ready, canEdit, applyChange, modal, openModal, closeModal }) {
  const progressNotes = ref('')
  const progressNotice = ref('')
  const notesField = ref(null)

  function openProgress(kind) {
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
      () => writeSessionProgress(session, progress),
    )
    if (!saved || !selected.value) return
    if (!ready.value) return closeModal()
    progressNotice.value = reset ? 'تمت إعادة ضبط الحلقة.' : complete ? 'تم تسجيل اكتمال الحلقة.' : 'تم حفظ الملاحظات.'
    await openModal('details')
  }

  return { progressNotes, progressNotice, notesField, openProgress, saveProgress }
}
