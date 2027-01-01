import type { Ref } from 'vue'
import type { ApplyChange } from '../../schedule/types.ts'
import { changeRoom, createRoom } from '../services/api.ts'

export function useRooms(applyChange: ApplyChange, roomFilter: Ref<string | null>) {
  function addRoom(name: string) {
    return applyChange(state => ({ ...state, rooms: [...state.rooms, name] }), client => createRoom(client, name))
  }

  async function replaceRoom(previousName: string, nextName = '') {
    const followsRoom = roomFilter.value === previousName
    const saved = await applyChange(
      state => ({
        ...state,
        rooms: nextName
          ? state.rooms.map(room => room === previousName ? nextName : room)
          : state.rooms.filter(room => room !== previousName),
        sessions: state.sessions.map(session => session.room === previousName ? { ...session, room: nextName } : session),
      }),
      (client, state) => {
        const id = state.roomIds.get(previousName)
        if (!id) throw Object.assign(new Error('Room no longer exists'), { code: 'PGRST116' })
        return changeRoom(client, id, nextName)
      },
    )
    if (saved && followsRoom) roomFilter.value = nextName || null
    return saved
  }

  return { addRoom, replaceRoom }
}
