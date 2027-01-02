<script setup lang="ts">
import NotificationSettings from '~/features/notifications/components/NotificationSettings.vue'
import TeacherSessionList from './TeacherSessionList.vue'
import { countdown, personalSchedule } from '../utils/personalSchedule'
import { zoneOption } from '#shared/utils/timeZones.js'

const { teacherProfile, sessions, timeZones, loadError } = useWorkspace().state
const zone = computed(() => timeZones.value.find(item => item.id === teacherProfile.value?.time_zone))
const now = ref(Date.now())
function tick() { now.value = Date.now() }
const timer = window.setInterval(tick, 15000)
window.addEventListener('focus', tick)
onUnmounted(() => {
  window.clearInterval(timer)
  window.removeEventListener('focus', tick)
})
const schedule = computed(() => teacherProfile.value && zone.value
  ? personalSchedule(sessions.value, teacherProfile.value.id, zone.value, now.value)
  : null)
const remaining = computed(() => schedule.value?.next ? countdown(schedule.value.next.start, now.value) : '')
</script>

<template>
  <section v-if="teacherProfile" class="teacher-portal">
    <h1>حلقاتي</h1>
    <p>{{ teacherProfile.name }} <span v-if="zone">· المواعيد بتوقيت {{ zoneOption(zone, new Date(now)) }}</span></p>
    <NotificationSettings :key="teacherProfile.id" />
    <p v-if="loadError" role="alert" class="form-error">{{ loadError }}</p>
    <template v-if="schedule">
      <TeacherSessionList title="اليوم" :rows="schedule.current" :next-id="schedule.next?.id" :remaining="remaining" />
      <TeacherSessionList title="الحلقات القادمة" :rows="schedule.upcoming" :next-id="schedule.next?.id" :remaining="remaining" />
    </template>
    <p v-else role="alert">تعذّر تحديد المنطقة الزمنية. تواصل مع الإدارة.</p>
  </section>
</template>

<style scoped>
.teacher-portal { width: min(100%, 960px); margin-inline: auto; color: var(--forest); overflow-wrap: anywhere; }
h1 { font-size: clamp(1.5rem, 3vw, 2rem); }
</style>
