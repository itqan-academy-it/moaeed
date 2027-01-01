import { changeRoom, createRoom } from './api.ts'

export function useRooms(applyChange, roomFilter) {
  function addRoom(name) {
    return applyChange(state => ({ ...state, rooms: [...state.rooms, name] }), client => createRoom(client, name))
  }

  async function replaceRoom(previousName, nextName = '') {
    const followsRoom = roomFilter.value === previousName
    const saved = await applyChange(
      state => ({
        ...state,
        rooms: nextName
          ? state.rooms.map(room => room === previousName ? nextName : room)
          : state.rooms.filter(room => room !== previousName),
        sessions: state.sessions.map(session => session.room === previousName ? { ...session, room: nextName } : session),
      }),
      (client, state) => changeRoom(client, state.roomIds.get(previousName), nextName),
    )
    if (saved && followsRoom) roomFilter.value = nextName || null
    return saved
  }

  return { addRoom, replaceRoom }
}
