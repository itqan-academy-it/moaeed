import { deleteExamples, deleteSession, deleteSessionsOnDate, writeSessionCopies } from './api.ts'

export function useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal }) {
  async function saveCopies(copies) {
    if (!copies.length || busy.value || !ready.value || !canEdit.value) return

    const saved = await applyChange(
      state => ({ ...state, sessions: [...state.sessions, ...copies] }),
      (client, state) => writeSessionCopies(client, copies, state.roomIds),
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
    return removeMatching(session => session.date === date, client => deleteSessionsOnDate(client, date))
  }

  function removeSession(id) {
    return removeMatching(session => session.id === id, client => deleteSession(client, id))
  }

  function removeExamples() {
    return removeMatching(session => session.demo, deleteExamples)
  }

  return { saveCopies, removeDaySessions, removeSession, removeExamples }
}
