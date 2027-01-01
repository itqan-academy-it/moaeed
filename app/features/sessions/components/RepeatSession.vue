<script setup>
import { toRefs, computed, ref } from 'vue'
import { Pencil, Repeat2 } from 'lucide-vue-next'
import {
  addDays, copySessionToDate, dateKey, dayNames, dayOfMonth, longDate, roomUrl, sessionSeriesId,
  weekLabel, weekStart,
} from '#shared/utils/calendar.js'

const props = defineProps({
  selected: Object,
  sessions: Array,
  selectedDate: Date,
  busy: Boolean,
  ready: Boolean,
  dateCalendar: String,
})
const emit = defineEmits(['save', 'edit'])

const { selected, sessions, selectedDate } = toRefs(props)
const repeatIntervals = [{ days: 1, label: 'اليوم التالي' }, { days: 7, label: 'الأسبوع التالي' }]
const repeatWeekOffset = ref(7)
const repeatSelection = ref([])
const repeatDatesUsed = computed(() => {
  if (!selected.value) return new Set()
  const series = sessionSeriesId(selected.value.id)
  return new Set(sessions.value.filter(session => sessionSeriesId(session.id) === series).map(session => session.date))
})
const repeatOptions = computed(() => selected.value ? repeatIntervals.map(({ days, label }) =>
  makeRepeatOption(addDays(selectedDate.value, days), label)) : [])
const repeatWeekStart = computed(() => selectedDate.value ? addDays(weekStart(selectedDate.value), repeatWeekOffset.value) : null)
const repeatWeekDays = computed(() => repeatWeekStart.value ? dayNames.map((name, index) =>
  makeRepeatOption(addDays(repeatWeekStart.value, index), name)) : [])
const availableRepeatDays = computed(() => repeatWeekDays.value.filter(day => day.copy && !day.exists))
const selectedCopies = computed(() => availableRepeatDays.value.filter(day => repeatSelection.value.includes(day.copy.date)).map(day => day.copy))
const allRepeatDaysSelected = computed(() => availableRepeatDays.value.length > 0 && selectedCopies.value.length === availableRepeatDays.value.length)

function makeRepeatOption(date, label) {
  const key = dateKey(date)
  const copy = copySessionToDate(selected.value, key)
  return { label, date, key, copy, exists: repeatDatesUsed.value.has(key) }
}

function chooseRepeatWeek(offset) {
  if (repeatWeekOffset.value === offset) return
  repeatWeekOffset.value = offset
  repeatSelection.value = []
}

function toggleAllRepeatDays() {
  repeatSelection.value = allRepeatDaysSelected.value ? [] : availableRepeatDays.value.map(day => day.copy.date)
}

function repeatSessions(requestedCopies) {
  const copies = requestedCopies.filter(copy => roomUrl(copy.link) && !repeatDatesUsed.value.has(copy.date))
  emit('save', copies)
}
</script>

<template>
  <p class="confirm-copy">{{ selected.title }}</p>
  <template v-if="roomUrl(selected.link)">
    <div class="repeat-options">
      <button v-for="option in repeatOptions" :key="option.key" type="button" class="button secondary"
        :disabled="busy || !ready || option.exists || !option.copy" @click="repeatSessions([option.copy])">
        <span>{{ option.label }}</span>
        <time :datetime="option.key">{{ longDate(option.date, dateCalendar) }}</time>
        <span v-if="option.exists" class="date-secondary">مكرّرة بالفعل</span>
        <span v-else-if="!option.copy" class="date-secondary">التوقيت غير متاح بسبب تغيير الساعة</span>
      </button>
    </div>
    <section class="repeat-week" aria-labelledby="repeat-week-title">
      <h3 id="repeat-week-title">اختيار أيام التكرار</h3>
      <div class="repeat-week-controls">
        <div class="view-switch" role="group" aria-label="أسبوع التكرار">
          <button type="button" :aria-pressed="repeatWeekOffset === 0" :disabled="busy"
            @click="chooseRepeatWeek(0)">أسبوع الحلقة</button>
          <button type="button" :aria-pressed="repeatWeekOffset === 7" :disabled="busy"
            @click="chooseRepeatWeek(7)">الأسبوع الذي يليه</button>
        </div>
        <button type="button" class="button secondary" :disabled="busy || !availableRepeatDays.length"
          @click="toggleAllRepeatDays">
          {{ allRepeatDaysSelected ? 'إلغاء تحديد الكل' : 'تحديد كل الأيام' }}
        </button>
      </div>
      <p class="date-secondary" aria-live="polite">{{ weekLabel(repeatWeekStart, addDays(repeatWeekStart, 6),
        dateCalendar) }}</p>
      <div class="repeat-week-days" role="group" aria-label="أيام التكرار">
        <label v-for="day in repeatWeekDays" :key="day.key" class="repeat-week-day"
          :class="{ unavailable: day.exists || !day.copy }">
          <span>{{ day.label }}</span>
          <time :datetime="day.key">{{ dayOfMonth(day.date, dateCalendar) }}</time>
          <input v-model="repeatSelection" type="checkbox" :value="day.key" :disabled="busy || day.exists || !day.copy"
            :aria-label="`${longDate(day.date, dateCalendar)}${day.exists ? '، الحلقة مجدولة' : ''}`" />
        </label>
      </div>
      <button type="button" class="button primary" :disabled="busy || !ready || !selectedCopies.length"
        @click="repeatSessions(selectedCopies)">
        <Repeat2 :size="16" /> تكرار في الأيام المحددة
      </button>
    </section>
  </template>
  <template v-else>
    <p class="form-error">أضف رابط الغرفة قبل تكرار الحلقة.</p>
    <div class="dialog-actions">
      <button type="button" class="button secondary" @click="$emit('edit', selected)">
        <Pencil :size="16" /> تعديل الحلقة
      </button>
    </div>
  </template>
</template>
