<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import {
  BellRing, BookOpen, CalendarDays, CircleAlert, CircleCheck, DoorOpen, Globe2, Plus, RefreshCw, Settings,
  Trash2, UserRound, UsersRound, X,
} from 'lucide-vue-next'
import { addDays, dateKey, formatTime, hasAssignedTeacher, longDate, weekStart } from './shared/calendar.js'
import { browserTimeZone } from './shared/timeZones.js'
import ScheduleToolbar from './modules/schedule/ScheduleToolbar.vue'
import itqanLogo from './assets/itqan-logo.png'
import quranStudyHero from './assets/itqan-quran-hero.webp'
import RoomManager from './modules/rooms/RoomManager.vue'
import { useRooms } from './modules/rooms/useRooms.js'
import TeacherManager from './modules/teachers/TeacherManager.vue'
import { useTeachers } from './modules/teachers/useTeachers.js'
import TimeZoneSettings from './modules/time-zones/TimeZoneSettings.vue'
import ReminderSettings from './modules/reminders/ReminderSettings.vue'
import ShareDay from './modules/sharing/ShareDay.vue'
import AgendaView from './modules/schedule/AgendaView.vue'
import WeekView from './modules/schedule/WeekView.vue'
import { useSchedule } from './modules/schedule/useSchedule.js'
import { useCalendar } from './modules/schedule/useCalendar.js'
import { useWeekCopy } from './modules/schedule/useWeekCopy.js'
import SessionDetails from './modules/sessions/SessionDetails.vue'
import SessionForm from './modules/sessions/SessionForm.vue'
import RepeatSession from './modules/sessions/RepeatSession.vue'
import { useSessionActions } from './modules/sessions/useSessionActions.js'
import { useSessionEditor } from './modules/sessions/useSessionEditor.js'
import { useProgress } from './modules/sessions/useProgress.js'

const viewerModals = ['details', 'sign-in', 'share-day']
const today = ref(new Date())
const firstDay = ref(weekStart(today.value))
const modal = ref(null)
const settingsSection = ref('reminders')
const {
  schedule, storageError, cloudConfigured, configurationError, user, authBusy, authError,
  ready, canEdit, busy, saving, loadError, writeError, canImport, signIn, signOut, refresh, applyChange, importLocal,
} = useSchedule(firstDay.value, () => modal.value !== null && !viewerModals.includes(modal.value))
const sessions = computed(() => schedule.value.sessions)
const timeZones = computed(() => schedule.value.timeZones ?? [])
const browserZoneLabel = computed(() => timeZones.value.find(zone => zone.iana_name === browserTimeZone)?.label ?? browserTimeZone)
const roomOptions = computed(() => schedule.value.rooms)
const assignedRooms = computed(() => new Set(sessions.value.map(session => session.room)))
const canManageTeachers = computed(() => cloudConfigured && canEdit.value)
const teacherEditor = ref(null)

const {
  dateCalendar, alternateCalendar, isNarrow, view, chosenDay, roomFilter, staffSearch,
  staffQuery, hasFilters, todayKey, isCurrentWeek, dates, dateRanges, weeklySessions, visibleSessions,
  hours, timelineHeight, days, agendaDays, activeDate, calendarDays, daySessionCounts, summary, hasExamples,
  goToToday, showSessionDate, sourceSessions,
} = useCalendar({ sessions, firstDay, today, roomOptions })
const { addRoom, replaceRoom } = useRooms(applyChange, roomFilter)
const needsTeachers = computed(() => ['teachers', 'form'].includes(modal.value)
  || (modal.value === 'settings' && settingsSection.value === 'zones'))
const { teachers, teachersLoading, teachersError, zoneUsage, refreshTeachers, refreshAfterTeacherChange } =
  useTeachers({ sessions, user, canManageTeachers, active: needsTeachers, refresh })

const toolbar = ref(null)
const dialog = ref(null)
const sessionForm = ref(null)
const selectedId = ref(null)
const dayToDelete = ref(null)
const dayToShare = ref(null)
const email = ref('')
const password = ref('')
const selected = computed(() => sessions.value.find(session => session.id === selectedId.value))
const selectedDate = computed(() => selected.value ? new Date(`${selected.value.date}T12:00:00`) : null)
const deleteDayCount = computed(() => daySessionCounts.value.get(dayToDelete.value?.key) ?? 0)
const shareableDays = computed(() => new Set(weeklySessions.value.filter(hasAssignedTeacher).map(session => session.date)))

const { draft, draftTiming, teacherPreview, formError, startDraft, saveSession } =
  useSessionEditor({ teachers, timeZones, cloudConfigured, roomOptions, roomFilter, applyChange })
const { saveCopies, removeDaySessions, removeSessions } =
  useSessionActions({ applyChange, busy, ready, canEdit, showSessionDate, closeModal })
const { progressNotes, progressNotice, notesField, openProgress, saveProgress } =
  useProgress({ selected, busy, ready, canEdit, applyChange, modal, openModal, closeModal })
const { copyDate, earliestCopyDate, copyWeek, destinationSessions, copySelectedWeek } = useWeekCopy({
  sessions, firstDay, dates, sourceSessions, applyChange, canEdit, busy, ready, writeError, cloudConfigured, refresh,
})

const modalTitle = computed(() => {
  if (modal.value === 'copy-week') return 'نسخ حلقات الأسبوع'
  if (modal.value === 'form') return selectedId.value ? 'تعديل الحلقة' : 'إضافة حلقة'
  if (modal.value === 'complete') return 'إتمام الحلقة'
  if (modal.value === 'notes') return selected.value?.notes ? 'تعديل الملاحظات' : 'إضافة ملاحظات'
  if (modal.value === 'reset-progress') return 'إعادة ضبط الحلقة'
  if (modal.value === 'delete') return 'حذف الحلقة'
  if (modal.value === 'examples') return 'مسح الحلقات التجريبية'
  if (modal.value === 'rooms') return 'إدارة الغرف'
  if (modal.value === 'teachers') {
    if (!teacherEditor.value) return 'إدارة المعلّمين'
    return teacherEditor.value.id ? 'تعديل بيانات المعلّم' : 'إضافة معلّم جديد'
  }
  if (modal.value === 'settings') return 'الإعدادات'
  if (modal.value === 'import') return 'استيراد الجدول المحلي'
  if (modal.value === 'sign-in') return 'تسجيل الدخول'
  if (modal.value === 'repeat') return 'تكرار الحلقة'
  if (modal.value === 'delete-day') return 'حذف حلقات اليوم'
  if (modal.value === 'share-day') return 'رسالة واتساب'
  return selected.value?.title
})

watch(canEdit, allowed => {
  if (!allowed && modal.value && !viewerModals.includes(modal.value)) dialog.value?.close()
})
watch(user, account => {
  if (!account && modal.value === 'share-day') dialog.value?.close()
})
watch(selected, session => {
  if (!session && ['details', 'repeat', 'complete', 'notes', 'reset-progress'].includes(modal.value)) dialog.value?.close()
})

async function logIn() {
  if (await signIn(email.value.trim(), password.value) && modal.value === 'sign-in') closeModal()
}

async function openModal(kind) {
  if (!canEdit.value && !viewerModals.includes(kind)) return
  if (['teachers', 'settings'].includes(kind) && !canManageTeachers.value) return
  if (kind === 'copy-week') copyDate.value = earliestCopyDate.value
  if (kind === 'sign-in') authError.value = ''
  if (kind === 'settings') settingsSection.value = 'reminders'
  writeError.value = ''
  modal.value = kind
  await nextTick()
  if (modal.value !== kind) return
  if (!dialog.value.open) dialog.value.showModal()
  if (kind === 'form' && !isNarrow.value) sessionForm.value?.focus()
  if (kind === 'notes') notesField.value?.focus()
}

function openForm(session = null, { date, start = '09:00' } = {}) {
  selectedId.value = session?.id ?? null
  const defaultDate = isNarrow.value && view.value === 'week' ? activeDate.value.key : dateKey(isCurrentWeek.value ? today.value : firstDay.value)
  startDraft(session, date ?? defaultDate, start)
  openModal('form')
}

function openSessionModal(session, kind = 'details') {
  selectedId.value = session.id
  progressNotice.value = ''
  openModal(kind)
}

function openDeleteDay(day) {
  dayToDelete.value = day
  openModal('delete-day')
}

function canShareDay(day) {
  return Boolean(user.value && shareableDays.value.has(day.key))
}

function openShareDay(day) {
  if (!canShareDay(day)) return
  dayToShare.value = day
  openModal('share-day')
}

function closeModal() {
  if (!saving.value) dialog.value?.close()
}

function resetModal() {
  if (dialog.value?.open) return
  if (modal.value === 'share-day') dayToShare.value = null
  progressNotes.value = ''
  if (modal.value === 'sign-in') password.value = ''
  if (modal.value === 'teachers') teacherEditor.value = null
  modal.value = null
}

async function finishSave(result) {
  const date = await result
  if (!date) return
  showSessionDate(date)
  closeModal()
}

async function confirmImport() {
  if (await importLocal()) closeModal()
}
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <div class="brand">
        <img :src="itqanLogo" class="brand-mark" alt="" width="56" height="56" />
        <div class="brand-text">
          <span class="brand-name">أكاديمية إتقان</span>
          <span class="brand-caption">حلقات الرجال</span>
        </div>
      </div>
      <nav v-if="ready && canEdit" class="management-nav" aria-label="إدارة الأكاديمية">
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('teachers')">
          <UsersRound :size="18" aria-hidden="true" /> إدارة المعلّمين
        </button>
        <button type="button" aria-haspopup="dialog" @click="openModal('rooms')">
          <DoorOpen :size="18" aria-hidden="true" /> إدارة الغرف
        </button>
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('settings')">
          <Settings :size="18" aria-hidden="true" /> الإعدادات
        </button>
      </nav>
      <div class="header-tools">
        <div class="header-date">
          <CalendarDays :size="16" aria-hidden="true" /> <time :datetime="todayKey">{{ longDate(today, dateCalendar)
          }}</time>
        </div>
        <button v-if="cloudConfigured && ready" type="button" class="icon-button refresh-schedule" :disabled="busy"
          aria-label="تحديث الجدول" title="تحديث الجدول" @click="refresh">
          <RefreshCw :size="17" aria-hidden="true" />
        </button>
        <div v-if="cloudConfigured && !configurationError" class="account-actions">
          <span v-if="user && ready && !canEdit" class="viewer-status">عرض فقط</span>
          <button v-if="user" type="button" class="button account-button" :disabled="saving || authBusy"
            @click="signOut">
            <UserRound :size="17" /> تسجيل الخروج
          </button>
          <button v-else type="button" class="button account-button" @click="openModal('sign-in')">
            <UserRound :size="17" /> تسجيل الدخول
          </button>
        </div>
      </div>
    </div>
  </header>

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
          <button type="button" class="button primary" :disabled="busy" @click="refresh">إعادة المحاولة</button>
        </div>
      </template>
    </section>
  </main>

  <main v-else class="workspace">
    <div class="page-heading">
      <div class="hero-art" aria-hidden="true">
        <img :src="quranStudyHero" alt="" fetchpriority="high" />
      </div>
      <div class="hero-copy">
        <h1>جدول حلقات القرآن</h1>
        <p aria-live="polite">{{ summary }} · المواعيد بتوقيت المتصفح ({{ browserZoneLabel }})</p>
        <div v-if="canEdit" class="heading-actions">
          <button class="button primary" type="button" :disabled="busy" @click="openForm()">
            <Plus :size="20" /> إضافة حلقة
          </button>
          <button v-if="canImport" type="button" class="button secondary" :disabled="busy"
            @click="openModal('import')">استيراد الجدول المحلي</button>
        </div>
      </div>
    </div>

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
        <button v-if="staffQuery" type="button" class="button secondary" @click="toolbar.clearStaffSearch()">مسح البحث</button>
        <button v-else type="button" class="button secondary" @click="roomFilter = null">عرض كل الغرف</button>
      </div>
      <WeekView v-else-if="view === 'week'" :days="days" :calendar-days="calendarDays" :hours="hours"
        :active-date="activeDate" :day-session-counts="daySessionCounts" :is-narrow="isNarrow" :busy="busy"
        :can-edit="canEdit" :today-key="todayKey" :staff-query="staffQuery" :room-filter="roomFilter"
        :browser-zone-label="browserZoneLabel" :timeline-height="timelineHeight" :can-share-day="canShareDay"
        @choose="chosenDay = $event" @create="openForm(null, $event)" @select="openSessionModal"
        @share="openShareDay" @delete="openDeleteDay" />
      <AgendaView v-else :agenda-days="agendaDays" :busy="busy" :can-edit="canEdit" :can-share-day="canShareDay"
        @create="openForm()" @select="openSessionModal" @share="openShareDay" @delete="openDeleteDay" />
    </section>

    <div v-if="canEdit && hasExamples" class="calendar-footer">
      <button type="button" class="examples-button" @click="openModal('examples')">مسح الحلقات التجريبية</button>
    </div>
  </main>

  <dialog ref="dialog" class="session-dialog" :class="{ 'teacher-directory-dialog': modal === 'teachers' && !teacherEditor }"
    aria-labelledby="dialog-title" @click.self="closeModal"
    @cancel="saving && $event.preventDefault()" @close="resetModal">
    <div v-if="modal" class="dialog-content">
      <header class="dialog-header">
        <h2 id="dialog-title">{{ modalTitle }}</h2>
        <button type="button" class="icon-button" aria-label="إغلاق" :disabled="saving" @click="closeModal">
          <X :size="21" />
        </button>
      </header>
      <p v-if="modal !== 'sign-in' && (writeError || (!ready && loadError))" class="storage-error form-error"
        role="alert">{{ writeError || loadError }}</p>

      <form v-if="modal === 'sign-in'" class="account-form" @submit.prevent="logIn">
        <label>البريد الإلكتروني<input v-model="email" type="email" dir="ltr" autocomplete="username"
            required /></label>
        <label>كلمة المرور<input v-model="password" type="password" dir="ltr" autocomplete="current-password"
            required /></label>
        <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
        <button type="submit" class="button primary" :disabled="authBusy">{{ authBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول' }}</button>
      </form>

      <form v-else-if="modal === 'copy-week'" class="account-form" @submit.prevent="finishSave(copySelectedWeek())">
        <p>الأسبوع المنسوخ: {{ dateRanges[0] }} (كل الغرف، عدد الحلقات: {{ sourceSessions.length }})</p>
        <label>اختر أي تاريخ في أسبوع لاحق للأسبوع المنسوخ<input v-model="copyDate" type="date" :min="earliestCopyDate" :disabled="busy" required /></label>
        <div v-if="copyWeek" aria-live="polite">
          <strong>الأسبوع المستهدف: من {{ longDate(copyWeek, dateCalendar) }} إلى {{ longDate(addDays(copyWeek, 6), dateCalendar) }}</strong>
          <p v-if="destinationSessions.length" class="storage-error">تنبيه: عدد الحلقات الموجودة في هذا الأسبوع هو {{ destinationSessions.length }}. سيُحذف جميعها من كل الغرف وتُستبدل بحلقات الأسبوع المنسوخ.</p>
          <p v-else>لا توجد حلقات في الأسبوع المستهدف.</p>
        </div>
        <button class="button primary" :disabled="busy || !ready || !copyWeek || !sourceSessions.length">
          {{ destinationSessions.length ? 'تأكيد استبدال حلقات الأسبوع' : 'نسخ الحلقات' }}
        </button>
      </form>

      <SessionForm v-else-if="modal === 'form'" ref="sessionForm" v-model:draft="draft" v-model:error="formError"
        :selected="selected" :draft-timing="draftTiming" :teachers="teachers" :room-options="roomOptions"
        :date-calendar="dateCalendar" :browser-zone-label="browserZoneLabel" :teachers-error="teachersError"
        :teacher-preview="teacherPreview" :cloud-configured="cloudConfigured" :teachers-loading="teachersLoading"
        :saving="saving" :busy="busy" :ready="ready" @retry="refreshTeachers" @cancel="closeModal"
        @save="finishSave(saveSession(selectedId !== null))" />

      <RoomManager v-else-if="modal === 'rooms'" :rooms="roomOptions" :assigned-rooms="assignedRooms"
        :busy="busy || !ready" :add-room="addRoom" :rename-room="replaceRoom" :delete-room="replaceRoom" />

      <TeacherManager v-else-if="modal === 'teachers' && canManageTeachers" v-model:editor="teacherEditor" v-model:saving="saving"
        :teachers="teachers" :time-zones="timeZones"
        :loading="teachersLoading" :load-error="teachersError" :reload="refreshAfterTeacherChange" />

      <template v-else-if="modal === 'settings' && canManageTeachers">
        <div class="view-switch settings-switch" role="group" aria-label="أقسام الإعدادات">
          <button type="button" :aria-pressed="settingsSection === 'reminders'" :disabled="saving"
            @click="settingsSection = 'reminders'">
            <BellRing :size="17" aria-hidden="true" /> التنبيهات
          </button>
          <button type="button" :aria-pressed="settingsSection === 'zones'" :disabled="saving"
            @click="settingsSection = 'zones'">
            <Globe2 :size="17" aria-hidden="true" /> المناطق الزمنية
          </button>
        </div>
        <ReminderSettings v-show="settingsSection === 'reminders'" v-model:saving="saving" @close="closeModal" />
        <TimeZoneSettings v-show="settingsSection === 'zones'" v-model:saving="saving"
          :time-zones="timeZones" :usage="zoneUsage" :usage-error="teachersError"
          :reload="refresh" :busy="busy || teachersLoading" @reload-usage="refreshTeachers" />
      </template>

      <template v-else-if="modal === 'import'">
        <p class="confirm-copy">استيراد الغرف والحلقات المحفوظة في هذا المتصفح إلى الجدول المشترك؟</p>
        <div class="dialog-actions">
          <button type="button" class="button primary" :disabled="busy || !canImport"
            @click="confirmImport">استيراد</button>
          <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
        </div>
      </template>

      <SessionDetails v-else-if="modal === 'details' && selected" :selected="selected" :selected-date="selectedDate"
        :date-calendar="dateCalendar" :alternate-calendar="alternateCalendar" :browser-zone-label="browserZoneLabel"
        :progress-notice="progressNotice" :can-edit="canEdit" :busy="busy" :ready="ready"
        @progress="openProgress" @edit="openForm" @open="openModal" />

      <template v-else-if="(modal === 'complete' || modal === 'notes') && selected && canEdit">
        <form class="progress-form" @submit.prevent="saveProgress">
          <div class="progress-context">
            <strong>{{ selected.title }}</strong>
            <p>{{ longDate(selectedDate, dateCalendar) }} · {{ formatTime(selected.start) }}</p>
          </div>
          <label for="session-notes">ملاحظات الحلقة <span v-if="modal === 'complete'">(اختياري)</span></label>
          <textarea id="session-notes" ref="notesField" v-model="progressNotes" :disabled="saving" rows="4"
            aria-describedby="notes-hint" placeholder="مثال: تمت مراجعة سورة الكهف حتى الآية ٢٠"></textarea>
          <p id="notes-hint" class="date-secondary">تظهر الملاحظات لمحرّري الجدول وتُرفق تلقائيًا بتنبيهات تيليجرام لمعلّم الحلقة. مشاركتها في واتساب اختيارية.</p>
          <p v-if="selected.notes && !progressNotes.trim()" class="form-error" role="alert">
            سيؤدي الحفظ إلى مسح الملاحظات السابقة.
          </p>
          <div class="dialog-actions">
            <button type="submit" class="button primary"
              :disabled="busy || !ready || (modal === 'notes' && progressNotes.trim() === (selected.notes || ''))">
              <CircleCheck v-if="modal === 'complete'" :size="17" />
              {{ saving ? 'جارٍ الحفظ…' : modal === 'complete' ? 'تأكيد الإتمام' : 'حفظ الملاحظات' }}
            </button>
            <button type="button" class="button secondary" :disabled="saving" @click="openModal('details')">إلغاء</button>
          </div>
        </form>
      </template>

      <template v-else-if="modal === 'reset-progress' && selected && canEdit">
        <div class="progress-context">
          <strong>{{ selected.title }}</strong>
          <p>{{ longDate(selectedDate, dateCalendar) }} · {{ formatTime(selected.start) }}</p>
        </div>
        <div class="progress-warning" role="alert">
          <CircleAlert :size="20" aria-hidden="true" />
          <p>
            {{ selected.completed ? 'ستعود الحلقة إلى حالة «غير مكتملة».' : '' }}
            {{ selected.notes ? 'ستُحذف ملاحظات هذه الحلقة نهائيًا.' : '' }}
            لن يتغيّر موعدها أو أي تكرار آخر لها.
          </p>
        </div>
        <div class="dialog-actions">
          <button type="button" class="button danger" :disabled="busy || !ready" @click="saveProgress">تأكيد إعادة الضبط</button>
          <button type="button" class="button secondary" :disabled="saving" @click="openModal('details')">إلغاء</button>
        </div>
      </template>

      <RepeatSession v-else-if="modal === 'repeat' && selected" :selected="selected" :sessions="sessions"
        :selected-date="selectedDate" :busy="busy" :ready="ready" :date-calendar="dateCalendar"
        @edit="openForm" @save="saveCopies" />

      <ShareDay v-else-if="modal === 'share-day' && dayToShare" :day-to-share="dayToShare" :user="user"
        :weekly-sessions="weeklySessions" :time-zones="timeZones" :can-edit="canEdit" :date-calendar="dateCalendar" />

      <template v-else-if="modal === 'delete-day' && dayToDelete">
        <p>حذف جميع الحلقات يوم <time :datetime="dayToDelete.key">{{ longDate(dayToDelete.date, dateCalendar) }}</time>؟
        </p>
        <p class="date-secondary">إجمالي الحلقات في جميع الغرف ({{ deleteDayCount }})</p>
        <div class="dialog-actions">
          <button type="button" class="button danger" :disabled="busy || !ready || !deleteDayCount"
            @click="deleteDayCount && removeDaySessions(dayToDelete.key)">
            <Trash2 :size="16" /> حذف جميع الحلقات
          </button>
          <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
        </div>
      </template>

      <template v-else>
        <p class="confirm-copy">{{ modal === 'examples' ? 'هل تريدين مسح جميع الحلقات التجريبية من الجدول؟' : `هل تريدين
          حذف حلقة «${selected?.title}» من الجدول؟` }}</p>
        <div class="dialog-actions">
          <button type="button" class="button primary" :disabled="busy || !ready" @click="removeSessions(selectedId, modal === 'examples')">{{ modal ===
            'examples' ? 'مسح الحلقات التجريبية' : 'حذف الحلقة' }}</button>
          <button type="button" class="button secondary" :disabled="saving"
            @click="modal === 'examples' ? closeModal() : openModal('details')">إلغاء</button>
        </div>
      </template>
    </div>
  </dialog>
</template>
