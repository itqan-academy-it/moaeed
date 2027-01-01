<script setup>
import { RefreshCw } from 'lucide-vue-next'
import { useReminderSettings } from '../composables/useReminderSettings.ts'

const saving = defineModel('saving', { type: Boolean, required: true })
defineEmits(['close'])
const {
  loading, savedMinutes, minutes, error, saved, valid, canSave, loadSettings, saveSettings,
} = useReminderSettings(saving)
</script>

<template>
  <section class="reminder-settings" aria-labelledby="reminder-heading">
    <h3 id="reminder-heading">تنبيهات المعلّمين</h3>
    <p class="date-secondary">يتلقّى المعلّم المرتبط بتيليجرام عند تفعيل التنبيهات رسالتين، الأولى قبل الحلقة بالمدة المحدّدة أدناه، والثانية عند بدايتها. تتضمّن كل رسالة ملاحظات الحلقة إن وُجدت.</p>
    <p v-if="loading" role="status">جارٍ تحميل الإعدادات…</p>
    <template v-else-if="savedMinutes === null">
      <p class="form-error" role="alert">{{ error }}</p>
      <AppButton type="button" tone="secondary" @click="loadSettings">
        <RefreshCw :size="16" aria-hidden="true" /> إعادة المحاولة
      </AppButton>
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
        <AppButton type="submit" :disabled="!canSave">{{ saving ? 'جارٍ الحفظ…' : 'حفظ الإعدادات' }}</AppButton>
        <AppButton type="button" tone="secondary" :disabled="saving" @click="$emit('close')">
          {{ minutes === savedMinutes ? 'إغلاق' : 'إلغاء' }}
        </AppButton>
      </div>
    </form>
  </section>
</template>

<style src="./ReminderSettings.css"></style>
