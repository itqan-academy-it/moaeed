<script setup>
import { onMounted, ref } from 'vue'
import { CircleAlert, CircleCheck } from 'lucide-vue-next'
import { formatTime, longDate } from '#shared/utils/calendar.js'

const props = defineProps({
  modal: String,
  selected: Object,
  selectedDate: Date,
  dateCalendar: String,
  busy: Boolean,
  ready: Boolean,
  saving: Boolean,
})
defineEmits(['save', 'cancel'])
const progressNotes = defineModel({ type: String, required: true })
const notesField = ref(null)

onMounted(() => {
  if (props.modal === 'notes') notesField.value?.focus()
})
</script>

<template>
  <div class="progress-context">
    <strong>{{ selected.title }}</strong>
    <p>{{ longDate(selectedDate, dateCalendar) }} · {{ formatTime(selected.start) }}</p>
  </div>

  <template v-if="modal === 'reset-progress'">
    <div class="progress-warning" role="alert">
      <CircleAlert :size="20" aria-hidden="true" />
      <p>
        {{ selected.completed ? 'ستعود الحلقة إلى حالة «غير مكتملة».' : '' }}
        {{ selected.notes ? 'ستُحذف ملاحظات هذه الحلقة نهائيًا.' : '' }}
        لن يتغيّر موعدها أو أي تكرار آخر لها.
      </p>
    </div>
    <div class="dialog-actions">
      <button type="button" class="button danger" :disabled="busy || !ready" @click="$emit('save')">تأكيد إعادة الضبط</button>
      <button type="button" class="button secondary" :disabled="saving" @click="$emit('cancel')">إلغاء</button>
    </div>
  </template>
  <form v-else class="progress-form" @submit.prevent="$emit('save')">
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
      <button type="button" class="button secondary" :disabled="saving" @click="$emit('cancel')">إلغاء</button>
    </div>
  </form>
</template>
