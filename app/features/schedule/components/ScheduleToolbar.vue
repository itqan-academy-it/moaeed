<script setup>
import { ref } from 'vue'
import {
  ChevronDown, ChevronLeft, ChevronRight, Columns3, Copy, DoorOpen, List, Search, X,
} from 'lucide-vue-next'
import { addDays, hijriCalendar } from '#shared/utils/calendar.js'

defineProps({
  dateRanges: Array,
  roomOptions: Array,
  signedIn: Boolean,
  canCopy: Boolean,
  canEdit: Boolean,
})
defineEmits(['today', 'copy'])

const firstDay = defineModel('firstDay', { type: Date, required: true })
const dateCalendar = defineModel('dateCalendar', { type: String, required: true })
const view = defineModel('view', { type: String, required: true })
const staffSearch = defineModel('staffSearch', { type: String, required: true })
const roomFilter = defineModel('roomFilter', { type: [String, null], required: true })
const staffSearchField = ref(null)

function clearStaffSearch() {
  staffSearch.value = ''
  staffSearchField.value?.focus()
}

defineExpose({ clearStaffSearch })
</script>

<template>
  <div class="toolbar">
    <div class="toolbar-week">
      <div class="toolbar-date">
        <div class="week-period" aria-live="polite">
          <h2>{{ dateRanges[0] }}</h2>
          <p class="date-secondary">{{ dateRanges[1] }}</p>
        </div>
        <div class="view-switch calendar-switch" role="group" aria-label="التقويم">
          <button type="button" aria-label="ميلادي" :aria-pressed="dateCalendar === 'gregory'"
            @click="dateCalendar = 'gregory'">م</button>
          <button type="button" aria-label="هجري" :aria-pressed="dateCalendar === hijriCalendar"
            @click="dateCalendar = hijriCalendar">ه</button>
        </div>
      </div>
      <div class="week-navigation" role="group" aria-label="التنقل بين الأسابيع">
        <button type="button" class="week-step" aria-label="الأسبوع السابق" title="الأسبوع السابق"
          @click="firstDay = addDays(firstDay, -7)">
          <ChevronRight :size="18" aria-hidden="true" /> <span>الأسبوع السابق</span>
        </button>
        <button type="button" class="today-button" @click="$emit('today')">الأسبوع الحالي</button>
        <button type="button" class="week-step" aria-label="الأسبوع التالي" title="الأسبوع التالي"
          @click="firstDay = addDays(firstDay, 7)">
          <span>الأسبوع التالي</span> <ChevronLeft :size="18" aria-hidden="true" />
        </button>
      </div>
      <button v-if="signedIn" type="button" class="button primary"
        :disabled="!canCopy"
        :title="canEdit ? 'نسخ حلقات الأسبوع إلى أسبوع آخر' : 'يتطلب نسخ الحلقات صلاحية التعديل'"
        @click="$emit('copy')">
        <Copy :size="17" aria-hidden="true" /> نسخ حلقات الأسبوع
      </button>
    </div>
    <div class="toolbar-controls">
      <div class="staff-search" role="search" aria-label="البحث في حلقات الأسبوع">
        <Search :size="17" class="staff-search-icon" aria-hidden="true" />
        <input ref="staffSearchField" v-model="staffSearch" type="search" autocomplete="off"
          aria-label="البحث باسم المعلّم أو المشرف" placeholder="ابحث باسم المعلّم أو المشرف" />
        <button v-if="staffSearch" type="button" class="staff-search-clear" aria-label="مسح البحث"
          @click="clearStaffSearch">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
      <span class="select-field room-filter" :class="{ 'is-filtered': roomFilter !== null }">
        <DoorOpen :size="17" class="room-filter-icon" aria-hidden="true" />
        <select v-model="roomFilter" aria-label="تصفية حسب الغرفة">
          <option :value="null">كل الغرف</option>
          <option v-for="room in roomOptions" :key="room" :value="room">{{ room }}</option>
          <option value="">بدون غرفة</option>
        </select>
        <ChevronDown :size="16" aria-hidden="true" />
      </span>
      <div class="view-switch" role="group" aria-label="طريقة العرض">
        <button type="button" :aria-pressed="view === 'week'" @click="view = 'week'">
          <Columns3 :size="16" aria-hidden="true" /> أسبوع
        </button>
        <button type="button" :aria-pressed="view === 'list'" @click="view = 'list'">
          <List :size="17" aria-hidden="true" /> قائمة
        </button>
      </div>
    </div>
  </div>
</template>
