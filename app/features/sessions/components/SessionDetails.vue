<script setup>
import {
  ArrowUpRight, CalendarDays, CircleCheck, Clock3, DoorOpen, GraduationCap, Link2, NotebookPen, Pencil,
  Repeat2, RotateCcw, ShieldCheck, Trash2,
} from 'lucide-vue-next'
import { endDayLabel, hasAssignedTeacher, longDate, roomUrl, sessionEndsNextDay } from '#shared/utils/calendar.js'
import { pendingTeacherLabel } from '../utils/labels.ts'
import SessionTime from './SessionTime.vue'

defineProps({
  selected: Object,
  selectedDate: Date,
  dateCalendar: String,
  alternateCalendar: String,
  browserZoneLabel: String,
  progressNotice: String,
  canEdit: Boolean,
  busy: Boolean,
  ready: Boolean,
})
defineEmits(['progress', 'open', 'edit'])
</script>

<template>
  <dl class="session-details">
    <div>
      <dt>
        <CalendarDays :size="17" /> تاريخ البدء
      </dt>
      <dd class="date-pair">
        <time :datetime="selected.date">{{ longDate(selectedDate, dateCalendar) }}</time>
        <time class="date-secondary" :datetime="selected.date">{{ longDate(selectedDate, alternateCalendar)
        }}</time>
      </dd>
    </div>
    <div>
      <dt>
        <Clock3 :size="17" /> الوقت
      </dt>
      <dd>
        <SessionTime :session="selected" />
        <span class="date-secondary">بتوقيت المتصفح ({{ browserZoneLabel }})</span>
        <span v-if="sessionEndsNextDay(selected)" class="date-secondary">ينتهي {{ endDayLabel(selected) }}</span>
      </dd>
    </div>
    <div>
      <dt>
        <GraduationCap :size="18" /> المعلّم
      </dt>
      <dd v-if="!hasAssignedTeacher(selected)" class="teacher-status">{{ pendingTeacherLabel }}</dd>
      <dd v-else>{{ selected.teacher }}</dd>
    </div>
    <div v-if="selected.coordinator">
      <dt>
        <ShieldCheck :size="17" /> المشرف
      </dt>
      <dd>{{ selected.coordinator }}</dd>
    </div>
    <div v-if="selected.room">
      <dt>
        <DoorOpen :size="17" /> اسم الغرفة
      </dt>
      <dd>{{ selected.room }}</dd>
    </div>
    <div>
      <dt>
        <Link2 :size="17" /> رابط الغرفة
      </dt>
      <dd v-if="roomUrl(selected.link)"><a :href="roomUrl(selected.link)" target="_blank"
          rel="noopener noreferrer">فتح الرابط
          <ArrowUpRight :size="16" />
        </a></dd>
      <dd v-else class="form-error">{{ canEdit ? 'أضف الرابط من تعديل الحلقة.' : 'الرابط غير متاح.' }}</dd>
    </div>
  </dl>
  <section v-if="canEdit" class="session-progress" aria-label="متابعة الحلقة">
    <div class="progress-heading">
      <strong>حالة الحلقة</strong>
      <span class="progress-badge" :class="{ completed: selected.completed }">
        <CircleCheck v-if="selected.completed" :size="16" aria-hidden="true" />
        {{ selected.completed ? 'مكتملة' : 'غير مكتملة' }}
      </span>
    </div>
    <p v-if="selected.notes" class="progress-notes">{{ selected.notes }}</p>
    <div class="progress-actions">
      <button v-if="!selected.completed" type="button" class="button primary" :disabled="busy || !ready"
        @click="$emit('progress', 'complete')">
        <CircleCheck :size="17" /> إتمام الحلقة
      </button>
      <button type="button" class="button secondary" :disabled="busy || !ready" @click="$emit('progress', 'notes')">
        <NotebookPen :size="17" /> {{ selected.notes ? 'تعديل الملاحظات' : 'إضافة ملاحظات' }}
      </button>
      <button v-if="selected.completed || selected.notes" type="button" class="button reset-progress"
        :disabled="busy || !ready" @click="$emit('progress', 'reset-progress')">
        <RotateCcw :size="16" /> إعادة ضبط
      </button>
    </div>
    <p v-if="progressNotice" role="status" class="progress-notice">{{ progressNotice }}</p>
  </section>
  <div v-if="canEdit" class="dialog-actions">
    <button type="button" class="button secondary" @click="$emit('edit', selected)">
      <Pencil :size="16" /> تعديل الحلقة
    </button>
    <button type="button" class="button secondary" @click="$emit('open', 'repeat')">
      <Repeat2 :size="16" /> تكرار
    </button>
    <button type="button" class="button danger" @click="$emit('open', 'delete')">
      <Trash2 :size="16" /> حذف
    </button>
  </div>
</template>
