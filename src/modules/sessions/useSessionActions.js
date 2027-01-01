import { deleteExamples, deleteSession, deleteSessionsOnDate, writeSessionCopies } from './api.js'

export function useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal }) {
  async function saveCopies(copies) {
    if (!copies.length || busy.value || !ready.value || !canEdit.value) return

    const saved = await applyChange(
      state => ({ ...state, sessions: [...state.sessions, ...copies] }),
      state => writeSessionCopies(copies, state.roomIds),
    )
    if (!saved) return
    showSessionDate(copies[0].date)
    closeModal()
  }

  async function removeMatching(matches, writeRemote) {
    const saved = await applyChange(
      state => ({ ...state, sessions: state.sessions.filter(session => !matches(session)) }),
      writeRemote,
    )
    if (saved) closeModal()
  }

  function removeDaySessions(date) {
    return removeMatching(session => session.date === date, () => deleteSessionsOnDate(date))
  }

  function removeSession(id) {
    return removeMatching(session => session.id === id, () => deleteSession(id))
  }

  function removeExamples() {
    return removeMatching(session => session.demo, deleteExamples)
  }

  return { saveCopies, removeDaySessions, removeSession, removeExamples }
}
