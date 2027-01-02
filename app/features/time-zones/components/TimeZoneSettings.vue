<script setup>
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { useTimeZoneEditor } from '../composables/useTimeZoneEditor.ts'
import { formatOffset, zonedTime } from '#shared/utils/timeZones.js'

const props = defineProps({
  timeZones: { type: Array, required: true },
  usage: { type: Map, required: true },
  usageError: { type: String, required: true },
  reload: { type: Function, required: true },
  busy: { type: Boolean, required: true },
})
const emit = defineEmits(['reload-usage'])
const saving = defineModel('saving', { type: Boolean, required: true })
const {
  offsets, regions, nameField, editing, removingId, name, offset, region, error, notice,
  changeRegion, resetForm, editZone, canDelete, confirmDelete, submitZone, removeZone,
} = useTimeZoneEditor(props, saving, () => emit('reload-usage'))
const offsetItems = offsets.map(value => ({ value, label: formatOffset(value) }))
const regionItems = computed(() => [
  { value: '', label: 'فرق ثابت طوال السنة' },
  ...regions.value.map(value => ({ value, label: value })),
])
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
        <AppSelect v-model="offset" :items="offsetItems" dir="ltr" aria-label="فرق التوقيت عن UTC"
          :disabled="busy || Boolean(region)" />
      </label>
      <label class="zone-rules">حساب فرق التوقيت
        <AppSelect :model-value="region" :items="regionItems" aria-label="حساب فرق التوقيت"
          :disabled="busy" @update:model-value="changeRegion" />
      </label>
      <p class="date-secondary">{{ region ? 'يتغيّر الفرق تلقائيًا حسب توقيت المنطقة في تاريخ الحلقة.' : 'اختر منطقة من القائمة إذا كان التوقيت يتغيّر صيفًا.' }}</p>
      <p v-if="editing && usage.has(editing.id)" class="date-secondary">تُطبّق التعديلات على تنبيهات المعلّمين المرتبطين بهذا التوقيت، وتبقى مواعيد الحلقات كما هي.</p>
      <div class="room-actions">
        <AppButton type="submit" :disabled="busy || !name.trim() || Boolean(removingId)">
          <Plus v-if="!editing" :size="16" aria-hidden="true" />
          {{ saving && !removingId ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'إضافة التوقيت' }}
        </AppButton>
        <AppButton v-if="editing" type="button" tone="secondary" :disabled="busy" @click="resetForm">إلغاء</AppButton>
      </div>
    </form>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p v-else-if="notice" class="share-copy-status" role="status">{{ notice }}</p>
    <h3 id="available-zones">المناطق الزمنية المتاحة</h3>
    <p v-if="usageError" class="form-error" role="alert">تعذّر التحقّق من التوقيتات المستخدمة.
      <AppButton type="button" tone="secondary" :disabled="busy" @click="emit('reload-usage')">إعادة المحاولة</AppButton>
    </p>
    <p v-if="!timeZones.length" class="date-secondary">لا توجد توقيتات مسجّلة.</p>
    <ul v-else class="room-list" aria-labelledby="available-zones">
      <li v-for="zone in timeZones" :key="zone.id">
        <div v-if="removingId === zone.id && !usage.has(zone.id)" class="room-remove-confirm">
          <p>حذف توقيت «{{ zone.label }}» من قائمة المعلّمين ورسائل واتساب؟</p>
          <div class="room-actions">
            <AppButton type="button" tone="danger" :disabled="!canDelete(zone)" @click="removeZone(zone)">تأكيد الحذف</AppButton>
            <AppButton type="button" tone="secondary" :disabled="busy" @click="removingId = null">إلغاء</AppButton>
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
            <AppButton type="button" tone="secondary" :aria-label="`تعديل توقيت ${zone.label}`" :disabled="busy" @click="editZone(zone)">
              <Pencil :size="14" aria-hidden="true" /> تعديل
            </AppButton>
            <AppButton type="button" tone="danger" :aria-label="`حذف توقيت ${zone.label}`" :disabled="!canDelete(zone)" @click="confirmDelete(zone)">
              <Trash2 :size="14" aria-hidden="true" /> حذف
            </AppButton>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>

<style src="./TimeZoneSettings.css"></style>
