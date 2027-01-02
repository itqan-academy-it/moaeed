<script setup>
import { ref } from 'vue'
import { endDayLabel, formatTime, longDate, sessionColors } from '#shared/utils/calendar.js'
import { pendingTeacherLabel } from '../utils/labels.ts'

const props = defineProps({
  selected: Object,
  draftTiming: Object,
  teachers: Array,
  roomOptions: Array,
  dateCalendar: String,
  browserZoneLabel: String,
  teachersError: String,
  teacherPreview: String,
  cloudConfigured: Boolean,
  teachersLoading: Boolean,
  saving: Boolean,
  busy: Boolean,
  ready: Boolean,
})
defineEmits(['save', 'cancel', 'retry'])

const draft = defineModel('draft', { type: Object, required: true })
const formError = defineModel('error', { type: String, required: true })
const roomItems = computed(() => [
  { label: 'بدون غرفة', value: '' },
  ...props.roomOptions.map(room => ({ label: room, value: room })),
])
const teacherItems = computed(() => {
  const { selected, teachers } = props
  const current = draft.value.teacher && !selected?.teacherId
  const items = teachers.map(teacher => ({ label: teacher.name, value: teacher.id }))
  if (selected?.teacherId && !teachers.some(teacher => teacher.id === selected.teacherId)) {
    items.unshift({ label: selected.teacher, value: selected.teacherId })
  }
  return [
    { label: current ? `${draft.value.teacher} (الاسم الحالي)` : 'اختر معلّمًا', value: null, disabled: !current },
    ...items,
  ]
})
const sessionTitle = ref(null)
defineExpose({ focus: () => sessionTitle.value?.inputRef?.focus() })
</script>

<template>
  <form class="session-form" @submit.prevent="$emit('save')" @input="formError = ''">
    <label class="full-field">اسم الحلقة<UInput class="w-full" ref="sessionTitle" v-model="draft.title" required maxlength="100"
        placeholder="مثال: مراجعة سورة الكهف" /></label>
    <div class="full-field date-time-fields">
      <label class="date-field">تاريخ البدء (ميلادي)<input v-model="draft.date" type="date" required />
        <time v-if="draft.date" class="date-secondary" :datetime="draft.date">{{
          longDate(new Date(`${draft.date}T12:00:00`), dateCalendar) }}</time>
      </label>
      <fieldset class="time-field">
        <legend>وقت البدء</legend>
        <div class="clock-inputs" dir="ltr">
          <input v-model="draft.start.hour" type="number" aria-label="ساعة البدء" min="1" max="12"
            required />
          <span aria-hidden="true">:</span>
          <input v-model="draft.start.minute" type="number" aria-label="دقائق البدء" min="0"
            max="59" required />
          <AppSelect v-model="draft.start.period" aria-label="فترة البدء"
            :items="[{ label: 'ص', value: 'am' }, { label: 'م', value: 'pm' }]" />
        </div>
      </fieldset>
      <fieldset class="time-field">
        <legend>مدة الحلقة</legend>
        <div class="duration-inputs">
          <label><input v-model="draft.durationHours" type="number" min="0" max="47" required /> ساعة</label>
          <label><input v-model="draft.durationMinutes" type="number" min="0" max="59" required /> دقيقة</label>
        </div>
      </fieldset>
      <output class="session-end-preview date-secondary">
        بتوقيت المتصفح ({{ browserZoneLabel }})
        <template v-if="draftTiming"> · الانتهاء {{ formatTime(draftTiming.end) }} {{ endDayLabel(draftTiming) }}</template>
      </output>
    </div>
    <div class="teacher-field">
      <label>المعلّم
        <AppSelect v-if="cloudConfigured" v-model="draft.teacherId" :items="teacherItems"
          :disabled="draft.teacherPending" aria-label="المعلّم" />
        <UInput class="w-full" v-else v-model="draft.teacher" :required="!draft.teacherPending" :disabled="draft.teacherPending"
          maxlength="100" placeholder="اسم المعلّم" />
      </label>
      <p v-if="cloudConfigured && teachersLoading" class="date-secondary" role="status">جارٍ تحميل المعلّمين…</p>
      <p v-else-if="cloudConfigured && teachersError" class="form-error" role="alert">{{ teachersError }}
        <AppButton type="button" tone="secondary" @click="$emit('retry')">إعادة المحاولة</AppButton></p>
      <p v-else-if="cloudConfigured && !teachers.length" class="date-secondary">يمكن إضافة معلّم من «إدارة المعلّمين».</p>
      <p v-else-if="teacherPreview" class="date-secondary" role="status">{{ teacherPreview }}</p>
      <label class="teacher-pending-option">
        <input v-model="draft.teacherPending" type="checkbox" /> {{ pendingTeacherLabel }}
      </label>
    </div>
    <label>المشرف<UInput class="w-full" v-model="draft.coordinator" maxlength="100" placeholder="اسم المشرف (اختياري)" /></label>
    <label>الغرفة
      <AppSelect v-model="draft.room" :items="roomItems" aria-label="الغرفة" />
    </label>
    <label>لون البطاقة
      <AppSelect v-model="draft.color" :items="sessionColors" :data-color="draft.color" aria-label="لون البطاقة">
        <template #leading><span class="color-swatch" aria-hidden="true"></span></template>
      </AppSelect>
    </label>
    <label class="full-field">رابط الغرفة<UInput class="w-full" v-model="draft.link" type="url" dir="ltr" placeholder="https://"
        required /></label>
    <p v-if="formError" class="form-error full-field" role="alert">{{ formError }}</p>
    <div class="dialog-actions full-field">
      <AppButton type="submit" :disabled="busy || !ready">{{ saving ? 'جارٍ الحفظ…' : 'حفظ الحلقة'}}</AppButton>
      <AppButton type="button" tone="secondary" :disabled="saving" @click="$emit('cancel')">إلغاء</AppButton>
    </div>
  </form>
</template>
