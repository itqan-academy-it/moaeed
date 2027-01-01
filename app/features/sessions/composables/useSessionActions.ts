import type { Session, SessionInput } from '#shared/types/schedule.ts'
import type { RemoteWrite, ScheduleControls } from '../../schedule/types.ts'
import { deleteExamples, deleteSession, deleteSessionsOnDate, writeSessionCopies } from '../services/api.ts'

type SessionActions = ScheduleControls & {
  showSessionDate: (date: string) => void
  closeModal: () => void
}

export function useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal }: SessionActions) {
  async function saveCopies(copies: (Session & SessionInput)[]) {
    const first = copies[0]
    if (!first || busy.value || !ready.value || !canEdit.value) return

    const saved = await applyChange(
      state => ({ ...state, sessions: [...state.sessions, ...copies] }),
      (client, state) => writeSessionCopies(client, copies, state.roomIds),
    )
    if (!saved) return
    showSessionDate(first.date)
    closeModal()
  }

  async function removeMatching(matches: (session: Session) => boolean, writeRemote: RemoteWrite) {
    const saved = await applyChange(
      state => ({ ...state, sessions: state.sessions.filter(session => !matches(session)) }),
      writeRemote,
    )
    if (saved) closeModal()
  }

  function removeDaySessions(date: string) {
    return removeMatching(session => session.date === date, client => deleteSessionsOnDate(client, date))
  }

  function removeSession(id: string) {
    return removeMatching(session => session.id === id, client => deleteSession(client, id))
  }

  function removeExamples() {
    return removeMatching(session => Boolean(session.demo), deleteExamples)
  }

  return { saveCopies, removeDaySessions, removeSession, removeExamples }
}
