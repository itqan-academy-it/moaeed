<script setup>
import { computed } from 'vue'
import RoomManager from './RoomManager.vue'
import { useRooms } from '../composables/useRooms.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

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
