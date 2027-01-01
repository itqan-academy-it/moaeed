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

  async function removeDaySessions(date) {
    const saved = await applyChange(
      state => ({ ...state, sessions: state.sessions.filter(session => session.date !== date) }),
      () => deleteSessionsOnDate(date),
    )
    if (saved) closeModal()
  }

  async function removeSessions(id, examples) {
    const saved = await applyChange(
      state => ({ ...state, sessions: state.sessions.filter(session => examples ? !session.demo : session.id !== id) }),
      () => examples ? deleteExamples() : deleteSession(id),
    )
    if (saved) closeModal()
  }

  return { saveCopies, removeDaySessions, removeSessions }
}
