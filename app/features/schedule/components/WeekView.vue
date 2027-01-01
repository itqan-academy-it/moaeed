<script setup>
import { hourHeight } from '../utils/layoutDay.ts'
import {
  BookOpen, CircleAlert, CircleCheck, Clock3, DoorOpen, GraduationCap, Link2, MessageCircle, Plus,
  ShieldCheck, Trash2,
} from 'lucide-vue-next'
import {
  endDayLabel, endDayOffset, formatTime, hasAssignedTeacher, normalizeSessionColor, roomUrl,
  sessionEndsNextDay,
} from '#shared/utils/calendar.js'
import { pendingTeacherLabel } from '~/features/sessions/utils/labels.ts'
import SessionTime from '~/features/sessions/components/SessionTime.vue'
import SessionActions from './SessionActions.vue'

defineProps({
  days: Array,
  calendarDays: Array,
  hours: Array,
  activeDate: Object,
  daySessionCounts: Map,
  isNarrow: Boolean,
  busy: Boolean,
  canEdit: Boolean,
  todayKey: String,
  staffQuery: String,
  roomFilter: String,
  browserZoneLabel: String,
  timelineHeight: Number,
  canShareDay: Function,
})
defineEmits(['select', 'share', 'delete', 'create', 'choose'])


function blockStyle(block) {
  return {
    '--block-top': `${block.top + 2}px`,
    '--block-height': `${block.height - 4}px`,
    '--block-start': `${block.lane * 100 / block.columns}%`,
    '--block-width': `${100 / block.columns}%`,
  }
}
</script>

<template>
  <div v-if="isNarrow" class="day-picker" role="group" aria-label="أيام الأسبوع">
    <button v-for="day in days" :key="day.key" type="button" :class="{ 'has-sessions': day.entries.length }"
      :disabled="Boolean(staffQuery) && !day.entries.length"
      :aria-pressed="day.key === activeDate.key" :aria-current="day.key === todayKey ? 'date' : undefined"
      :aria-label="`${day.label}${day.entries.length ? `، عدد الحلقات ${day.entries.length}` : ''}`"
      @click="$emit('choose', day.key)">
      <span>{{ day.name }}</span>
      <strong>{{ day.number }}</strong>
    </button>
  </div>
  <div
    v-if="isNarrow && ((canEdit && daySessionCounts.get(activeDate.key)) || canShareDay(activeDate))"
    class="day-actions">
    <AppButton v-if="canEdit" type="button" tone="danger" :disabled="busy"
      :aria-label="`حذف حلقات ${activeDate.label}`" @click="$emit('delete', activeDate)">
      <Trash2 :size="15" /> حذف حلقات هذا اليوم
    </AppButton>
    <AppButton v-if="canShareDay(activeDate)" type="button" tone="secondary" class="share-day-button"
      @click="$emit('share', activeDate)">
      <MessageCircle :size="16" /> رسالة واتساب
    </AppButton>
  </div>
  <div v-if="isNarrow && !canEdit && !calendarDays[0].entries.length" class="empty-state">
    <BookOpen :size="29" aria-hidden="true" />
    <p>{{ roomFilter === null ? 'لا توجد حلقات في هذا اليوم.' : 'لا توجد حلقات مطابقة في هذا اليوم.' }}</p>
  </div>
  <div v-else class="week-grid" :class="{ 'single-day': isNarrow }"
    :style="{ '--hour-height': `${hourHeight}px`, '--timeline-height': `${timelineHeight}px` }">
    <div class="time-axis" aria-hidden="true">
      <div class="axis-heading">الوقت</div>
      <div v-for="hour in hours" :key="hour" class="axis-hour"><bdi dir="ltr">{{ formatTime(`${hour}:00`) }}</bdi>
      </div>
    </div>
    <section v-for="day in calendarDays" :key="day.key" class="day-column"
      :class="{ 'is-today': day.key === todayKey, weekend: day.date.getDay() >= 5 }" :aria-label="day.label">
      <h3 class="day-heading" :aria-current="day.key === todayKey ? 'date' : undefined">
        <span class="day-name">{{ day.name }}</span>
        <span class="day-number">{{ day.number }}</span>
      </h3>
      <button v-if="!isNarrow && canShareDay(day)" type="button" class="day-share"
        :aria-label="`رسالة واتساب ليوم ${day.label}`" title="رسالة واتساب" @click="$emit('share', day)">
        <MessageCircle :size="16" />
      </button>
      <button v-if="!isNarrow && canEdit && daySessionCounts.get(day.key)" type="button" class="day-delete"
        :disabled="busy" :aria-label="`حذف حلقات ${day.label}`" title="حذف جميع حلقات هذا اليوم"
        @click="$emit('delete', day)">
        <Trash2 :size="15" />
      </button>
      <div class="day-timeline">
        <template v-if="canEdit">
          <button v-for="hour in hours" :key="hour" type="button" class="hour-slot" :disabled="busy"
            :aria-label="`إضافة حلقة يوم ${day.label} الساعة ${formatTime(`${hour}:00`)}`" title="إضافة حلقة"
            @click="$emit('create', { date: day.key, start: `${hour}:00` })">
            <Plus :size="16" aria-hidden="true" />
          </button>
        </template>
        <div class="session-track">
          <div v-for="block in day.blocks" :key="block.session.id" class="session-block"
            :data-color="normalizeSessionColor(block.session.color)"
            :class="{ 'needs-link': !roomUrl(block.session.link), 'teacher-pending': !hasAssignedTeacher(block.session), compact: block.height < 37, short: block.height < 65 }"
            :style="blockStyle(block)">
            <button type="button" class="session-card"
              :aria-label="`${block.session.title}${canEdit && block.session.completed ? '، مكتملة' : ''}، من ${formatTime(block.session.start)} إلى ${formatTime(block.session.end)} ${endDayLabel(block.session)} بتوقيت ${browserZoneLabel}${hasAssignedTeacher(block.session) ? '' : `، ${pendingTeacherLabel}`}`"
              @click="$emit('select', block.session)">
              <strong class="session-title">
                <CircleCheck v-if="canEdit && block.session.completed" class="completed-icon" :size="14" aria-hidden="true" />
                <CircleAlert v-if="block.height < 52 && !hasAssignedTeacher(block.session)" :size="12"
                  class="teacher-status-icon" aria-hidden="true" />
                <abbr v-if="sessionEndsNextDay(block.session)" :title="endDayLabel(block.session)" dir="ltr" aria-hidden="true">+{{ endDayOffset(block.session) }}</abbr>
                {{ block.session.title }}
              </strong>
              <span v-if="block.height >= 37" class="card-row session-time" :title="`بتوقيت ${browserZoneLabel}`">
                <Clock3 :size="13" />
                <SessionTime :session="block.session" />
              </span>
              <span v-if="block.height >= 52 && !hasAssignedTeacher(block.session)" class="card-row teacher-status">
                <CircleAlert :size="14" aria-hidden="true" /><span :title="pendingTeacherLabel">{{ pendingTeacherLabel }}</span>
              </span>
              <span v-else-if="block.height >= 52" class="card-row">
                <GraduationCap :size="14" /><span :title="`المعلّم: ${block.session.teacher}`">{{
                  block.session.teacher }}</span>
              </span>
              <span v-if="block.height >= 100 && block.session.coordinator" class="card-row">
                <ShieldCheck :size="13" /><span :title="`المشرف: ${block.session.coordinator}`">{{
                  block.session.coordinator }}</span>
              </span>
              <span v-if="block.height >= 83 && !roomUrl(block.session.link)" class="card-row">
                <Link2 :size="13" /> {{ canEdit ? 'رابط الغرفة مطلوب' : 'الرابط غير متاح' }}
              </span>
              <span v-else-if="block.height >= 83 && block.session.room" class="card-row">
                <DoorOpen :size="13" /><span>{{ block.session.room }}</span>
              </span>
            </button>
            <SessionActions :session="block.session" :can-edit="canEdit"
              @repeat="$emit('select', block.session, 'repeat')" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
