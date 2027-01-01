<script setup>
import { computed } from 'vue'
import RoomManager from './RoomManager.vue'
import { useRooms } from '../composables/useRooms.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const { state, calendar } = useWorkspace()
const { roomOptions, sessions, busy, ready, applyChange } = state
const { roomFilter } = calendar
const sessionCounts = computed(() => {
  const counts = new Map()
  for (const { room } of sessions.value) {
    if (room) counts.set(room, (counts.get(room) ?? 0) + 1)
  }
  return counts
})
const { addRoom, replaceRoom } = useRooms(applyChange, roomFilter)
</script>

<template>
  <section class="rooms-panel">
    <h1>إدارة الغرف <span class="room-count">{{ roomOptions.length }}</span></h1>
    <RoomManager :rooms="roomOptions" :session-counts="sessionCounts"
      :busy="busy || !ready" :add-room="addRoom" :rename-room="replaceRoom" :delete-room="replaceRoom" />
  </section>
</template>

<style>
.room-count { display: inline-block; vertical-align: middle; background: var(--accent-soft); color: var(--accent); border-radius: 20px; padding: 2px 12px; font-size: 1rem; }
.rooms-panel .room-form { padding: 16px; background: var(--surface-muted); border-radius: 12px; gap: 12px; }
.rooms-panel .room-list { grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr)); gap: 12px; }
.rooms-panel .room-list li { border-radius: 12px; }
.rooms-panel .room-list-row { display: flex; flex-wrap: wrap; justify-content: space-between; padding: 14px; gap: 12px; }
.rooms-panel .room-list-row > span { flex: 1 1 9rem; min-width: 0; font-weight: 600; }
.rooms-panel .room-list-row small { display: block; color: var(--muted); font-weight: 400; }
.rooms-panel .room-list .button { min-height: 44px; }
@container (max-width: 26rem) {
  .rooms-panel .room-actions { width: 100%; }
  .rooms-panel .room-actions .button { flex: 1; }
}
</style>
