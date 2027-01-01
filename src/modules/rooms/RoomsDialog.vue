<script setup>
import { computed } from 'vue'
import RoomManager from './RoomManager.vue'
import { useRooms } from './useRooms.js'
import { useWorkspace } from '../schedule/workspace.js'
import ScheduleDialog from '../schedule/ScheduleDialog.vue'

const { state, calendar } = useWorkspace()
const { roomOptions, sessions, busy, ready, applyChange } = state
const { roomFilter } = calendar
const assignedRooms = computed(() => new Set(sessions.value.map(session => session.room)))
const { addRoom, replaceRoom } = useRooms(applyChange, roomFilter)
</script>

<template>
  <ScheduleDialog title="إدارة الغرف">
    <RoomManager :rooms="roomOptions" :assigned-rooms="assignedRooms"
      :busy="busy || !ready" :add-room="addRoom" :rename-room="replaceRoom" :delete-room="replaceRoom" />
  </ScheduleDialog>
</template>
