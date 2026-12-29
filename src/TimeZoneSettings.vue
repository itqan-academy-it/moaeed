<script setup>
import { ref } from 'vue'
import { Plus } from 'lucide-vue-next'
import { addTimeZone } from './cloudSchedule.js'
import { formatOffset, zonedTime } from './timeZones.js'

const props = defineProps({
  timeZones: { type: Array, required: true },
  reload: { type: Function, required: true },
  busy: { type: Boolean, required: true },
})
const saving = defineModel('saving', { type: Boolean, required: true })
const offsets = Array.from({ length: 105 }, (_, i) => -720 + i * 15)
const name = ref('')
const offset = ref(0)
const error = ref('')
const notice = ref('')

async function submitZone() {
  const label = name.value.trim()
  if (props.busy || !label) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    await addTimeZone(label, offset.value)
    name.value = ''
    offset.value = 0
    if (await props.reload()) {
      notice.value = `تمت إضافة توقيت ${label} إلى خيارات المعلّمين ورسائل واتساب.`
    } else {
      error.value = 'تم حفظ التوقيت. حدّث الجدول لعرضه في القائمة.'
    }
  } catch (failure) {
    error.value = failure.code === '23505' ? 'يوجد توقيت بهذا الاسم.' : 'تعذّرت إضافة التوقيت. حاول مرة أخرى.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="zone-settings" aria-labelledby="zone-heading">
    <h3 id="zone-heading">إضافة توقيت جديد</h3>
    <p class="date-secondary">يظهر التوقيت الجديد عند اختيار توقيت المعلّم أو رسالة واتساب.</p>
    <form class="room-form zone-form" @submit.prevent="submitZone" @input="error = ''; notice = ''">
      <label>اسم التوقيت
        <input v-model="name" maxlength="80" required placeholder="مثال: دبي" :disabled="busy" />
      </label>
      <label>فرق التوقيت عن UTC
        <select v-model="offset" dir="ltr" :disabled="busy">
          <option v-for="value in offsets" :key="value" :value="value">{{ formatOffset(value) }}</option>
        </select>
      </label>
      <p class="date-secondary">فرق التوقيت المضاف هنا ثابت طوال السنة. يتغيّر توقيت القاهرة تلقائيًا مع التوقيت الصيفي.</p>
      <button type="submit" class="button primary" :disabled="busy || !name.trim()">
        <Plus :size="16" aria-hidden="true" /> {{ saving ? 'جارٍ الحفظ…' : 'إضافة التوقيت' }}
      </button>
    </form>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-else-if="notice" class="share-copy-status" role="status">{{ notice }}</p>
    <h3 id="available-zones">المناطق الزمنية المتاحة</h3>
    <ul class="room-list" aria-labelledby="available-zones">
      <li v-for="zone in timeZones" :key="zone.id" class="room-list-row">
        <span>{{ zone.label }}</span>
        <bdi dir="ltr">{{ formatOffset(zonedTime(new Date(), zone).offset) }}</bdi>
      </li>
    </ul>
  </section>
</template>
