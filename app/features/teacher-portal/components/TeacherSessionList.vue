<script setup lang="ts">
import { DoorOpen, ExternalLink } from 'lucide-vue-next'
import { formatTime, longDate } from '#shared/utils/calendar.js'
import type { PersonalSession } from '../utils/personalSchedule'

defineProps<{ title: string, rows: PersonalSession[], nextId?: string, remaining: string }>()

function dateLabel(day: string) {
  return longDate(new Date(day + 'T12:00:00'), 'gregory')
}
</script>

<template>
  <section class="personal-group">
    <h2>{{ title }} <span>({{ rows.length }})</span></h2>
    <p v-if="!rows.length" class="no-lessons">لا توجد حلقات في هذه الفترة.</p>
    <ul v-else>
      <li v-for="row in rows" :key="row.id" :class="{ live: row.live }">
        <div>
          <strong v-if="row.live" class="lesson-status">جارية الآن</strong>
          <strong v-else-if="row.id === nextId" class="lesson-status">تبدأ بعد {{ remaining }}</strong>
          <h3>{{ row.title }}</h3>
          <time :datetime="new Date(row.start).toISOString()">
            {{ dateLabel(row.from.date) }} · {{ formatTime(row.from.time) }}
          </time>
          إلى
          <time :datetime="new Date(row.end).toISOString()">
            {{ row.until.date !== row.from.date ? dateLabel(row.until.date) : '' }}
            {{ formatTime(row.until.time) }}
          </time>
          <p v-if="row.room" class="lesson-room"><DoorOpen :size="16" aria-hidden="true" /> {{ row.room }}</p>
        </div>
        <AppButton v-if="row.url" :href="row.url" target="_blank" rel="noopener noreferrer"
          :aria-label="'الانضمام إلى ' + row.title" :tone="row.live ? 'primary' : 'secondary'">
          <ExternalLink :size="16" aria-hidden="true" /> الانضمام للحلقة
        </AppButton>
        <span v-else>رابط الحلقة غير متاح</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.personal-group { margin-block-start: 24px; }
h2 { font-size: 1.18rem; color: var(--forest); }
h2 span, .no-lessons { color: var(--muted); font-weight: 400; }
ul { list-style: none; padding: 0; margin: 10px 0; display: grid; gap: 12px; }
li, .no-lessons {
  padding: clamp(14px, 2vw, 22px);
  border: 1px solid var(--line);
  border-radius: 14px;
  background: white;
}
li { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; justify-content: space-between; color: var(--muted); }
li > div { min-width: 0; overflow-wrap: anywhere; }
.live { border-inline-start: 5px solid var(--accent); background: var(--paper); }
h3 { color: var(--forest); font-size: 1.1rem; margin-block-end: 4px; }
.lesson-status { display: inline-block; background: var(--accent-soft); color: var(--accent); border-radius: 20px; padding: 3px 10px; font-size: .85rem; margin-block-end: 8px; }
.lesson-room { display: flex; align-items: center; gap: 6px; margin-block-start: 6px; }
@media (max-width: 620px) {
  li > div, li :deep(.button) { width: 100%; }
}
</style>
