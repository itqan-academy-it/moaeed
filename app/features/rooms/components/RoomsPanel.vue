<script setup>
import { computed } from 'vue'
import RoomManager from './RoomManager.vue'
import { useRooms } from '../composables/useRooms.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const { state, calendar } = useWorkspace()
const { roomOptions, sessions, busy, ready, applyChange } = state
const { roomFilter } = calendar
const assignedRooms = computed(() => new Set(sessions.value.map(session => session.room)))
const { addRoom, replaceRoom } = useRooms(applyChange, roomFilter)
</script>

<template>
  <section>
    <h1>إدارة الغرف</h1>
    <RoomManager :rooms="roomOptions" :assigned-rooms="assignedRooms"
      :busy="busy || !ready" :add-room="addRoom" :rename-room="replaceRoom" :delete-room="replaceRoom" />
  </section>
</template>
