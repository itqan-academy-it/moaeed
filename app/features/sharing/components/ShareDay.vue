<script setup>
import { toRefs, computed, ref, watch } from 'vue'
import { Copy } from 'lucide-vue-next'
import { longDate } from '#shared/utils/calendar.js'
import { zoneOption } from '#shared/utils/timeZones.js'
import { formatWhatsAppDay } from '../utils/whatsapp.ts'

const props = defineProps({
  dayToShare: Object,
  user: Object,
  weeklySessions: Array,
  timeZones: Array,
  canEdit: Boolean,
  dateCalendar: String,
})

const { dayToShare, user, weeklySessions, timeZones, canEdit } = toRefs(props)
const zoneItems = computed(() => timeZones.value.map(zone => ({
  value: zone.id, label: zoneOption(zone, dayToShare.value.date),
})))
const messageZoneId = ref('')
const includeNotes = ref(false)
const includeStatus = ref(false)
const messageZone = computed(() => timeZones.value.find(zone => zone.id === messageZoneId.value))
const messageField = ref(null)
const copyStatus = ref('')
const whatsAppMessage = computed(() => dayToShare.value && messageZone.value
  ? formatWhatsAppDay(dayToShare.value, weeklySessions.value, messageZone.value, {
    includeNotes: canEdit.value && includeNotes.value, includeStatus: canEdit.value && includeStatus.value,
  }) : '')
watch(whatsAppMessage, () => { copyStatus.value = '' })

async function copyWhatsAppMessage() {
  const field = messageField.value
  const message = whatsAppMessage.value
  if (!user.value || !field || !message) return

  let status = 'تم نسخ الرسالة.'
  try {
    await navigator.clipboard.writeText(message)
  } catch {
    if (messageField.value !== field || message !== whatsAppMessage.value) return
    field.focus()
    field.select()
    status = 'الرسالة محدّدة. انسخها من قائمة النسخ.'
  }
  if (messageField.value === field && message === whatsAppMessage.value) copyStatus.value = status
}
</script>

<template>
  <p class="share-date">{{ longDate(dayToShare.date, dateCalendar) }}</p>
  <div v-if="timeZones.length" class="room-form message-zone">
    <label>بأي توقيت تظهر المواعيد للناس في الرسالة؟
      <AppSelect v-model="messageZoneId" :items="zoneItems" placeholder="اختر توقيت الرسالة"
        aria-label="توقيت الرسالة" required />
    </label>
  </div>
  <fieldset v-if="canEdit && timeZones.length" class="share-options">
    <legend>ماذا تريد أن يظهر في الرسالة؟</legend>
    <label><input v-model="includeStatus" type="checkbox" name="include-status" /> حالة الحلقة</label>
    <label><input v-model="includeNotes" type="checkbox" name="include-notes" /> الملاحظات</label>
  </fieldset>
  <template v-if="whatsAppMessage">
    <textarea ref="messageField" class="share-message" aria-label="نص رسالة واتساب" :value="whatsAppMessage"
      rows="14" readonly></textarea>
    <div v-if="user" class="dialog-actions">
      <AppButton type="button" @click="copyWhatsAppMessage">
        <Copy :size="17" /> نسخ الرسالة
      </AppButton>
    </div>
    <p v-if="user && copyStatus" class="share-copy-status" role="status">{{ copyStatus }}</p>
  </template>
  <p v-else-if="!timeZones.length">لا توجد مناطق زمنية متاحة. يمكن للمسؤول إضافتها من الإعدادات.</p>
  <p v-else-if="messageZone">لا توجد حلقات لها معلّمون محدّدون للمشاركة في هذا اليوم.</p>
  <p v-else class="date-secondary">ستظهر حلقات اليوم المحدد بتاريخها ووقتها في المنطقة التي تختارها.</p>
</template>
