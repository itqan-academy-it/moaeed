<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import { readTeacherReminderSettings, saveTeacherReminderLead } from './cloudSchedule.js'

const saving = defineModel('saving', { type: Boolean, required: true })
defineEmits(['close'])

const loading = ref(true)
const savedMinutes = ref(null)
const minutes = ref(null)
const error = ref('')
const saved = ref(false)
const valid = computed(() => Number.isInteger(minutes.value) && minutes.value >= 1 && minutes.value <= 1440)
const canSave = computed(() => !saving.value && valid.value && minutes.value !== savedMinutes.value)

watch(minutes, () => {
  error.value = ''
  saved.value = false
})

async function loadSettings() {
  loading.value = true
  error.value = ''
  try {
    const settings = await readTeacherReminderSettings()
    savedMinutes.value = minutes.value = settings.lead_minutes
  } catch {
    error.value = 'تعذّر تحميل إعدادات التنبيهات.'
  } finally {
    loading.value = false
  }
}

async function saveSettings() {
  if (!canSave.value) return
  saving.value = true
  error.value = ''
  try {
    const settings = await saveTeacherReminderLead(minutes.value)
    savedMinutes.value = settings.lead_minutes
    saved.value = true
  } catch {
    error.value = 'تعذّر حفظ الإعدادات. حاول مرة أخرى.'
  } finally {
    saving.value = false
  }
}

onMounted(loadSettings)
</script>

<template>
  <section class="reminder-settings" aria-labelledby="reminder-heading">
    <h3 id="reminder-heading">تنبيهات المعلّمين</h3>
    <p class="date-secondary">يتلقّى المعلّم المرتبط بتيليجرام عند تفعيل التنبيهات رسالتين، الأولى قبل الحلقة بالمدة المحدّدة أدناه، والثانية عند بدايتها. تتضمّن كل رسالة ملاحظات الحلقة إن وُجدت.</p>
    <p v-if="loading" role="status">جارٍ تحميل الإعدادات…</p>
    <template v-else-if="savedMinutes === null">
      <p class="form-error" role="alert">{{ error }}</p>
      <button type="button" class="button secondary" @click="loadSettings">
        <RefreshCw :size="16" aria-hidden="true" /> إعادة المحاولة
      </button>
    </template>
    <form v-else class="account-form" @submit.prevent="saveSettings">
      <label>موعد التنبيه الأول قبل الحلقة (بالدقائق)
        <input v-model.number="minutes" type="number" min="1" max="1440" step="1" inputmode="numeric"
          required :disabled="saving" :aria-invalid="!valid" aria-describedby="reminder-range" />
      </label>
      <p id="reminder-range" :class="valid ? 'date-secondary' : 'form-error'">اختر عددًا صحيحًا من 1 إلى 1440 دقيقة.</p>
      <div class="reminder-presets" role="group" aria-label="مدد مقترحة">
        <button v-for="value in [15, 30, 60]" :key="value" type="button" :disabled="saving"
          :aria-pressed="minutes === value" @click="minutes = value">{{ value }} دقيقة</button>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <p v-else-if="saved" class="share-copy-status" role="status">تم حفظ توقيت التذكير.</p>
      <div class="dialog-actions">
        <button type="submit" class="button primary" :disabled="!canSave">{{ saving ? 'جارٍ الحفظ…' : 'حفظ الإعدادات' }}</button>
        <button type="button" class="button secondary" :disabled="saving" @click="$emit('close')">
          {{ minutes === savedMinutes ? 'إغلاق' : 'إلغاء' }}
        </button>
      </div>
    </form>
  </section>
</template>
