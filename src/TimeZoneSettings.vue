<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { deleteTimeZone, saveTimeZone } from './cloudSchedule.js'
import { formatOffset, zonedTime } from './timeZones.js'

const props = defineProps({
  timeZones: { type: Array, required: true },
  usage: { type: Map, required: true },
  usageError: { type: String, required: true },
  reload: { type: Function, required: true },
  busy: { type: Boolean, required: true },
})
const emit = defineEmits(['reload-usage'])
const saving = defineModel('saving', { type: Boolean, required: true })
const offsets = Array.from({ length: 105 }, (_, i) => -720 + i * 15)
const regions = computed(() => [...new Set([
  'UTC', 'Africa/Cairo', 'Asia/Riyadh', ...props.timeZones.map(zone => zone.iana_name).filter(Boolean),
  ...(Intl.supportedValuesOf?.('timeZone') ?? []),
])].sort())
const nameField = ref(null)
const editing = ref(null)
const removingId = ref(null)
const name = ref('')
const offset = ref(0)
const region = ref('')
const error = ref('')
const notice = ref('')

watch(() => props.usage, usage => {
  if (usage.has(removingId.value)) removingId.value = null
})

function changeRegion(event) {
  region.value = event.target.value
  if (region.value) offset.value = zonedTime(new Date(), { iana_name: region.value }).offset
}

function resetForm() {
  editing.value = null
  removingId.value = null
  name.value = ''
  offset.value = 0
  region.value = ''
  error.value = ''
  notice.value = ''
}

async function editZone(zone) {
  resetForm()
  editing.value = zone
  name.value = zone.label
  region.value = zone.iana_name ?? ''
  offset.value = zonedTime(new Date(), zone).offset
  await nextTick()
  nameField.value?.focus()
}

function canDelete(zone) {
  return !props.busy && !props.usageError && !props.usage.has(zone.id)
}

function confirmDelete(zone) {
  if (!canDelete(zone)) return
  removingId.value = zone.id
  error.value = ''
  notice.value = ''
}

async function changeZone(action, message) {
  if (props.busy) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
    if (!removingId.value || editing.value?.id === removingId.value) resetForm()
    else removingId.value = null
    if (await props.reload()) {
      notice.value = message
    } else {
      error.value = 'تم حفظ التغيير. حدّث الجدول لعرض القائمة الجديدة.'
    }
  } catch (failure) {
    if (failure.code === '23503') {
      removingId.value = null
      error.value = 'لا يمكن حذف توقيت مرتبط بمعلّم أو حلقة. غيّر توقيت المعلّم أولًا.'
      emit('reload-usage')
    } else if (failure.code === '23505') error.value = 'يوجد توقيت بهذا الاسم أو بهذه المنطقة الزمنية.'
    else if (failure.code === 'PGRST116') error.value = 'تغيّر هذا التوقيت. حدّث الجدول وحاول مرة أخرى.'
    else if (failure.code === '22023') error.value = 'المنطقة الزمنية المحدّدة غير متاحة.'
    else error.value = 'تعذّر حفظ التغيير. حاول مرة أخرى.'
  } finally {
    saving.value = false
  }
}

function submitZone() {
  const label = name.value.trim()
  if (!label || removingId.value) return
  const id = editing.value?.id
  const ianaName = region.value || null
  const offsetMinutes = ianaName && editing.value?.iana_name === ianaName
    ? editing.value.utc_offset_minutes : offset.value
  return changeZone(() => saveTimeZone({ id, label, offsetMinutes, ianaName }),
    id ? `تم تحديث توقيت ${label}.` : `تمت إضافة توقيت ${label} إلى خيارات المعلّمين ورسائل واتساب.`)
}

function removeZone(zone) {
  if (removingId.value !== zone.id || !canDelete(zone)) return
  return changeZone(() => deleteTimeZone(zone.id), `تم حذف توقيت ${zone.label}.`)
}
</script>

<template>
  <section class="zone-settings" aria-labelledby="zone-heading">
    <h3 id="zone-heading">{{ editing ? 'تعديل التوقيت' : 'إضافة توقيت جديد' }}</h3>
    <p class="date-secondary">تظهر هذه التوقيتات عند اختيار توقيت المعلّم أو رسالة واتساب.</p>
    <form class="room-form zone-form" @submit.prevent="submitZone" @input="error = ''; notice = ''">
      <label>اسم التوقيت
        <input ref="nameField" v-model="name" maxlength="80" required placeholder="مثال: دبي" :disabled="busy" />
      </label>
      <label>فرق التوقيت عن UTC
        <select v-model="offset" dir="ltr" :disabled="busy || Boolean(region)">
          <option v-for="value in offsets" :key="value" :value="value">{{ formatOffset(value) }}</option>
        </select>
      </label>
      <label class="zone-rules">حساب فرق التوقيت
        <select :value="region" :disabled="busy" @change="changeRegion">
          <option value="">فرق ثابت طوال السنة</option>
          <option v-for="value in regions" :key="value" :value="value">{{ value }}</option>
        </select>
      </label>
      <p class="date-secondary">{{ region ? 'يتغيّر الفرق تلقائيًا حسب توقيت المنطقة في تاريخ الحلقة.' : 'اختر منطقة من القائمة إذا كان التوقيت يتغيّر صيفًا.' }}</p>
      <p v-if="editing && usage.has(editing.id)" class="date-secondary">تُطبّق التعديلات على تنبيهات المعلّمين المرتبطين بهذا التوقيت، وتبقى مواعيد الحلقات كما هي.</p>
      <div class="room-actions">
        <button type="submit" class="button primary" :disabled="busy || !name.trim() || Boolean(removingId)">
          <Plus v-if="!editing" :size="16" aria-hidden="true" />
          {{ saving && !removingId ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'إضافة التوقيت' }}
        </button>
        <button v-if="editing" type="button" class="button secondary" :disabled="busy" @click="resetForm">إلغاء</button>
      </div>
    </form>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-else-if="notice" class="share-copy-status" role="status">{{ notice }}</p>
    <h3 id="available-zones">المناطق الزمنية المتاحة</h3>
    <p v-if="usageError" class="form-error" role="alert">تعذّر التحقّق من التوقيتات المستخدمة.
      <button type="button" class="button secondary" :disabled="busy" @click="emit('reload-usage')">إعادة المحاولة</button>
    </p>
    <p v-if="!timeZones.length" class="date-secondary">لا توجد توقيتات مسجّلة.</p>
    <ul v-else class="room-list" aria-labelledby="available-zones">
      <li v-for="zone in timeZones" :key="zone.id">
        <div v-if="removingId === zone.id && !usage.has(zone.id)" class="room-remove-confirm">
          <p>حذف توقيت «{{ zone.label }}» من قائمة المعلّمين ورسائل واتساب؟</p>
          <div class="room-actions">
            <button type="button" class="button danger" :disabled="!canDelete(zone)" @click="removeZone(zone)">تأكيد الحذف</button>
            <button type="button" class="button secondary" :disabled="busy" @click="removingId = null">إلغاء</button>
          </div>
        </div>
        <div v-else class="room-list-row">
          <div class="zone-name">
            <strong>{{ zone.label }}</strong> <bdi dir="ltr">{{ formatOffset(zonedTime(new Date(), zone).offset) }}</bdi>
            <span v-if="usage.has(zone.id)" class="zone-usage">
              {{ usage.get(zone.id) === 'sessions' ? 'مرتبط بحلقات' : 'مرتبط بمعلّمين' }} · غيّر توقيت المعلّم قبل الحذف
            </span>
          </div>
          <div class="room-actions">
            <button type="button" class="button secondary" :aria-label="`تعديل توقيت ${zone.label}`" :disabled="busy" @click="editZone(zone)">
              <Pencil :size="14" aria-hidden="true" /> تعديل
            </button>
            <button type="button" class="button danger" :aria-label="`حذف توقيت ${zone.label}`" :disabled="!canDelete(zone)" @click="confirmDelete(zone)">
              <Trash2 :size="14" aria-hidden="true" /> حذف
            </button>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>
