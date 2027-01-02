<script setup>
import { computed, ref } from 'vue'
import { BookOpen, Plus } from 'lucide-vue-next'
import quranStudyHero from '~/assets/images/itqan-quran-hero.webp'
import { hasAssignedTeacher } from '#shared/utils/calendar.js'
import AgendaView from './AgendaView.vue'
import ScheduleToolbar from './ScheduleToolbar.vue'
import WeekView from './WeekView.vue'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const { state, calendar, dialogs } = useWorkspace()
const {
  busy, ready, canEdit, canImport, user, roomOptions, browserZoneLabel, cloudConfigured,
  configurationError, storageError, loadError, authError, refresh, profileUnavailable,
} = state
const { openModal, openSessionModal, openForm, openDay } = dialogs
const {
  firstDay, dateCalendar, isNarrow, view, chosenDay, roomFilter, staffSearch,
  staffQuery, hasFilters, todayKey, dateRanges, weeklySessions, visibleSessions,
  hours, timelineHeight, days, agendaDays, activeDate, calendarDays, daySessionCounts, summary, hasExamples,
  goToToday, sourceSessions,
} = calendar
const toolbar = ref(null)
const shareableDays = computed(() => new Set(weeklySessions.value.filter(hasAssignedTeacher).map(session => session.date)))

function canShareDay(day) {
  return Boolean(user.value && shareableDays.value.has(day.key))
}

function openShareDay(day) {
  if (canShareDay(day)) openDay('share-day', day)
}
</script>

<template>
  <main v-if="cloudConfigured && !ready" class="workspace">
    <section class="account-panel" aria-labelledby="account-title">
      <h1 id="account-title">الجدول المشترك</h1>
      <p v-if="configurationError" class="form-error" role="alert">أكمل إعداد عنوان المشروع والمفتاح القابل للنشر في
        Supabase.</p>
      <p v-else-if="!loadError" role="status">جارٍ تحميل الجدول…</p>
      <template v-else>
        <p class="form-error" role="alert">{{ loadError }}</p>
        <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
        <div class="dialog-actions">
          <AppButton type="button" :disabled="busy" @click="refresh">إعادة المحاولة</AppButton>
        </div>
      </template>
    </section>
  </main>

  <main v-else class="workspace schedule-page">
    <div class="page-heading">
      <div class="hero-art" aria-hidden="true">
        <img :src="quranStudyHero" alt="" fetchpriority="high" />
      </div>
      <div class="hero-copy">
        <h1>جدول حلقات القرآن</h1>
        <p aria-live="polite">{{ summary }} · المواعيد بتوقيت المتصفح ({{ browserZoneLabel }})</p>
        <div v-if="canEdit" class="heading-actions">
          <AppButton type="button" :disabled="busy" @click="openForm()">
            <Plus :size="20" /> إضافة حلقة
          </AppButton>
          <AppButton v-if="canImport" type="button" tone="secondary" :disabled="busy"
            @click="openModal('import')">استيراد الجدول المحلي</AppButton>
        </div>
      </div>
    </div>

    <p v-if="user && profileUnavailable" role="alert" class="storage-error">
      تعذّر التحقق من حساب المعلّم.
      <AppButton type="button" tone="secondary" :disabled="busy" @click="refresh">إعادة المحاولة</AppButton>
    </p>
    <p v-if="storageError" class="storage-error" role="status">تعذّر حفظ التغييرات في هذا المتصفح.</p>
    <p v-if="loadError || (user && authError)" class="storage-error" role="alert">{{ loadError || authError }}</p>

    <section class="calendar-panel" aria-label="جدول حلقات القرآن">
      <ScheduleToolbar ref="toolbar" v-model:first-day="firstDay" v-model:date-calendar="dateCalendar"
        v-model:view="view" v-model:staff-search="staffSearch" v-model:room-filter="roomFilter"
        :date-ranges="dateRanges" :room-options="roomOptions" :signed-in="Boolean(user)" :can-edit="canEdit"
        :can-copy="ready && canEdit && !busy && sourceSessions.length > 0"
        @today="goToToday" @copy="openModal('copy-week')" />

      <div v-if="hasFilters && !visibleSessions.length && (staffQuery || view !== 'week' || !canEdit)" class="empty-state">
        <BookOpen :size="29" aria-hidden="true" />
        <p>لا توجد حلقات مطابقة في هذا الأسبوع.</p>
        <AppButton v-if="staffQuery" type="button" tone="secondary" @click="toolbar.clearStaffSearch()">مسح البحث</AppButton>
        <AppButton v-else type="button" tone="secondary" @click="roomFilter = null">عرض كل الغرف</AppButton>
      </div>
      <WeekView v-else-if="view === 'week'" :days="days" :calendar-days="calendarDays" :hours="hours"
        :active-date="activeDate" :day-session-counts="daySessionCounts" :is-narrow="isNarrow" :busy="busy"
        :can-edit="canEdit" :today-key="todayKey" :staff-query="staffQuery" :room-filter="roomFilter"
        :browser-zone-label="browserZoneLabel" :timeline-height="timelineHeight" :can-share-day="canShareDay"
        @choose="chosenDay = $event" @create="openForm(null, $event)" @select="openSessionModal"
        @share="openShareDay" @delete="openDay('delete-day', $event)" />
      <AgendaView v-else :agenda-days="agendaDays" :busy="busy" :can-edit="canEdit" :can-share-day="canShareDay"
        @create="openForm()" @select="openSessionModal" @share="openShareDay" @delete="openDay('delete-day', $event)" />
    </section>

    <div v-if="canEdit && hasExamples" class="calendar-footer">
      <button type="button" class="examples-button" @click="openModal('examples')">مسح الحلقات التجريبية</button>
    </div>
  </main>
</template>
