<script setup>
import { ArrowUpRight, Repeat2 } from 'lucide-vue-next'
import { roomUrl } from '#shared/utils/calendar.js'

defineProps({
  session: Object,
  canEdit: Boolean,
  agenda: Boolean,
})
defineEmits(['repeat'])
</script>

<template>
  <div v-if="canEdit || roomUrl(session.link)" :class="agenda ? 'agenda-actions' : 'card-actions'">
    <button v-if="canEdit" type="button" class="repeat-action" :aria-label="`تكرار ${session.title}`"
      title="تكرار الحلقة" @click="$emit('repeat')">
      <Repeat2 :size="agenda ? 17 : 15" />
    </button>
    <a v-if="roomUrl(session.link)" :class="agenda ? 'agenda-link' : 'card-link'" :href="roomUrl(session.link)" target="_blank"
      rel="noopener noreferrer" :aria-label="`فتح رابط ${session.title}`" title="فتح رابط الغرفة">
      <ArrowUpRight :size="agenda ? 17 : 15" />
    </a>
  </div>
</template>
