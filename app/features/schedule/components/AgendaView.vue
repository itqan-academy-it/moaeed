<script setup>
import {
  BookOpen, CircleAlert, CircleCheck, Clock3, DoorOpen, GraduationCap, Link2, MessageCircle, Plus,
  ShieldCheck, Trash2,
} from 'lucide-vue-next'
import {
  endDayLabel, hasAssignedTeacher, normalizeSessionColor, roomUrl, sessionEndsNextDay,
} from '#shared/utils/calendar.js'
import { pendingTeacherLabel } from '~/features/sessions/utils/labels.ts'
import SessionTime from '~/features/sessions/components/SessionTime.vue'
import SessionActions from './SessionActions.vue'

defineProps({
  agendaDays: Array,
  canEdit: Boolean,
  busy: Boolean,
  canShareDay: Function,
})
defineEmits(['select', 'share', 'delete', 'create'])
</script>

<template>
  <div class="agenda">
    <div v-if="!agendaDays.length" class="empty-state">
      <BookOpen :size="29" aria-hidden="true" />
      <p>لا توجد حلقات في هذا الأسبوع.</p>
      <AppButton v-if="canEdit" type="button" tone="secondary" @click="$emit('create')">
        <Plus :size="17" /> إضافة حلقة
      </AppButton>
    </div>
    <section v-for="day in agendaDays" :key="day.key" class="agenda-day">
      <div class="agenda-day-heading">
        <h3>{{ day.label }}</h3>
        <div v-if="canEdit || canShareDay(day)" class="agenda-day-actions">
          <AppButton v-if="canEdit" type="button" tone="danger" :disabled="busy"
            :aria-label="`حذف حلقات ${day.label}`" @click="$emit('delete', day)">
            <Trash2 :size="15" /> حذف حلقات هذا اليوم
          </AppButton>
          <AppButton v-if="canShareDay(day)" type="button" tone="secondary" class="share-day-button" @click="$emit('share', day)">
            <MessageCircle :size="16" /> رسالة واتساب
          </AppButton>
        </div>
      </div>
      <div v-for="session in day.entries" :key="session.id" class="agenda-row"
        :data-color="normalizeSessionColor(session.color)"
        :class="{ 'needs-link': !roomUrl(session.link), 'teacher-pending': !hasAssignedTeacher(session) }">
        <button type="button" class="agenda-card" @click="$emit('select', session)">
          <span class="agenda-time">
            <Clock3 :size="16" /><SessionTime :session="session" />
            <small v-if="sessionEndsNextDay(session)">{{ endDayLabel(session) }}</small>
          </span>
          <strong>{{ session.title }}
            <span v-if="canEdit && session.completed" class="progress-badge completed">
              <CircleCheck :size="14" aria-hidden="true" /> مكتملة
            </span>
          </strong>
          <span v-if="!hasAssignedTeacher(session)" class="agenda-detail teacher-status">
            <CircleAlert :size="17" aria-hidden="true" /> {{ pendingTeacherLabel }}
          </span>
          <span v-else class="agenda-detail">
            <GraduationCap :size="17" /> {{ session.teacher }}
          </span>
          <span v-if="session.coordinator" class="agenda-detail">
            <ShieldCheck :size="16" /> {{ session.coordinator }}
          </span>
          <span v-if="!roomUrl(session.link)" class="agenda-detail">
            <Link2 :size="16" /> {{ canEdit ? 'رابط الغرفة مطلوب' : 'الرابط غير متاح' }}
          </span>
          <span v-else-if="session.room" class="agenda-detail">
            <DoorOpen :size="16" /> {{ session.room }}
          </span>
        </button>
        <SessionActions agenda :session="session" :can-edit="canEdit"
          @repeat="$emit('select', session, 'repeat')" />
      </div>
    </section>
  </div>
</template>
