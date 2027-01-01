<script setup>
import { formatTime } from '#shared/utils/calendar.js'

defineProps({
  session: Object,
})
</script>

<template>
  <span class="time-range" dir="rtl">
    <bdi dir="ltr">{{ formatTime(session.start) }}</bdi> – <bdi dir="ltr">{{ formatTime(session.end) }}</bdi>
  </span>
</template>
