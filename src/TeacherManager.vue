<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { Copy, Link2, Pencil, Plus, RefreshCw, Trash2, Unplug } from 'lucide-vue-next'
import {
  addTimeZone, clearTeacherTelegram, deleteTeacher, issueTeacherInvite, readTeacherReminderSettings, saveTeacher, saveTeacherReminderLead,
} from './cloudSchedule.js'
import { defaultTeacherTimeZone, formatOffset, zoneOption } from './timeZones.js'

const props = defineProps({
  teachers: { type: Array, required: true },
  timeZones: { type: Array, required: true },
  loading: { type: Boolean, required: true },
  loadError: { type: String, required: true },
  reload: { type: Function, required: true },
})

const botName = import.meta.env.TELEGRAM_BOT_USERNAME.trim().replace(/^@/, '')
const botConfigured = /^[A-Za-z0-9_]{5,32}$/.test(botName)
const inviteDate = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
const zoneLabels = computed(() => new Map(props.timeZones.map(zone => [zone.id, zoneOption(zone)])))
const offsets = Array.from({ length: 105 }, (_, i) => -720 + i * 15)
const zoneForm = ref(null)
const zoneName = ref('')
const zoneOffset = ref(0)
const zoneError = ref('')
const name = ref('')
const timeZone = ref(defaultTeacherTimeZone)
const nameField = ref(null)
const editingId = ref(null)
const confirmation = ref(null)
const invite = ref(null)
const inviteField = ref(null)
const error = ref('')
const notice = ref('')
const saving = ref(false)
const busy = computed(() => props.loading || saving.value)
const leadMinutes = ref(null)
const reminderSettingsError = ref('')
const reminderSettingsNotice = ref('')
const savingReminderSettings = ref(false)
const currentInvite = computed(() => {
  const teacher = props.teachers.find(teacher => teacher.id === invite.value?.teacherId)
  return teacher && !teacher.telegram_linked_at ? { ...invite.value, teacherName: teacher.name } : null
})

function hasPendingInvite(teacher) {
  return Date.parse(teacher.telegram_invite_expires_at) > Date.now()
}

function resetForm() {
  name.value = ''
  timeZone.value = defaultTeacherTimeZone
  editingId.value = null
  error.value = ''
}

async function editTeacher(teacher) {
  confirmation.value = null
  editingId.value = teacher.id
  name.value = teacher.name
  timeZone.value = teacher.time_zone ?? defaultTeacherTimeZone
  error.value = ''
  notice.value = ''
  await nextTick()
  nameField.value?.focus()
}

async function submitZone() {
  if (busy.value || !zoneName.value.trim()) return
  saving.value = true
  zoneError.value = ''
  notice.value = ''
  try {
    const { id } = await addTimeZone(zoneName.value.trim(), zoneOffset.value)
    await props.reload(true)
    if (zoneLabels.value.has(id)) timeZone.value = id
    zoneName.value = ''
    zoneOffset.value = 0
    zoneForm.value.open = false
    notice.value = 'تمت إضافة التوقيت إلى خيارات المعلّمين ورسائل واتساب.'
  } catch (failure) {
    zoneError.value = failure.code === '23505' ? 'يوجد توقيت بهذا الاسم.' : 'تعذّرت إضافة التوقيت. حدّث القائمة وحاول مرة أخرى.'
  } finally {
    saving.value = false
  }
}

async function change(action, failureMessage, scheduleChanged = false) {
  if (busy.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
    await props.reload(scheduleChanged)
  } catch (failure) {
    if (failure.code === '23505') error.value = 'يوجد معلّم بهذا الاسم بالفعل.'
    else if (failure.code === '42501') error.value = 'هذا الحساب لا يملك صلاحية إدارة المعلّمين.'
    else error.value = failureMessage
  } finally {
    saving.value = false
  }
}

function submitTeacher() {
  const nextName = name.value.trim()
  if (!nextName) {
    error.value = 'أدخل اسم المعلّم.'
    return
  }
  const id = editingId.value
  return change(async () => {
    await saveTeacher(nextName, timeZone.value, id)
    resetForm()
    confirmation.value = null
    notice.value = id ? 'تم حفظ بيانات المعلّم.' : 'تمت إضافة المعلّم.'
  }, 'تعذّر حفظ المعلّم. حدّث القائمة وحاول مرة أخرى.', Boolean(id))
}

onMounted(async () => {
  try {
    const settings = await readTeacherReminderSettings()
    leadMinutes.value = settings.lead_minutes
  } catch {
    reminderSettingsError.value = 'تعذّر تحميل إعداد توقيت التذكير.'
  }
})

async function saveReminderSettings() {
  if (savingReminderSettings.value || !Number.isInteger(leadMinutes.value)) return
  savingReminderSettings.value = true
  reminderSettingsError.value = ''
  reminderSettingsNotice.value = ''
  try {
    const settings = await saveTeacherReminderLead(leadMinutes.value)
    leadMinutes.value = settings.lead_minutes
    reminderSettingsNotice.value = 'تم حفظ توقيت التذكير.'
  } catch {
    reminderSettingsError.value = 'تعذّر حفظ توقيت التذكير.'
  } finally {
    savingReminderSettings.value = false
  }
}

function createInvite(teacher) {
  return change(async () => {
    const { code, expires_at: expiresAt } = await issueTeacherInvite(teacher.id)
    invite.value = { teacherId: teacher.id, url: `https://t.me/${botName}?start=${code}`, expiresAt }
    confirmation.value = null
    await nextTick()
    inviteField.value?.focus()
    inviteField.value?.select()
  }, 'تعذّر إنشاء الدعوة. حدّث القائمة للتحقّق من حالة الربط وحاول مرة أخرى.')
}

async function copyInvite() {
  const field = inviteField.value
  if (!field || !currentInvite.value) return
  try {
    await navigator.clipboard.writeText(currentInvite.value.url)
    notice.value = 'تم نسخ رابط الدعوة.'
  } catch {
    field.focus()
    field.select()
    notice.value = 'رابط الدعوة محدّد. انسخه من قائمة النسخ.'
  }
}

function confirmChange(teacher, mode) {
  confirmation.value = { teacherId: teacher.id, mode }
  error.value = ''
  notice.value = ''
}

function applyConfirmation(teacher) {
  const remove = confirmation.value?.mode === 'delete'
  return change(async () => {
    if (remove) {
      await deleteTeacher(teacher.id)
      if (editingId.value === teacher.id) resetForm()
    } else {
      await clearTeacherTelegram(teacher.id)
    }
    if (invite.value?.teacherId === teacher.id) invite.value = null
    confirmation.value = null
    notice.value = remove ? 'تم حذف المعلّم.' : 'تم إلغاء ربط تيليجرام والدعوة.'
  }, remove ? 'تعذّر حذف المعلّم.' : 'تعذّر إلغاء الربط أو الدعوة.', remove)
}
</script>

<template>
  <form class="room-form" @submit.prevent="submitTeacher">
    <label>
      اسم المعلّم
      <input ref="nameField" v-model="name" maxlength="100" required :disabled="busy" @input="error = ''" />
    </label>
    <label>
      المنطقة الزمنية للمعلّم
      <select v-model="timeZone" :disabled="busy" required>
        <option v-for="zone in timeZones" :key="zone.id" :value="zone.id">{{ zoneLabels.get(zone.id) }}</option>
      </select>
    </label>
    <div class="room-actions">
      <button type="submit" class="button primary" :disabled="busy || !zoneLabels.has(timeZone)">
        <Plus v-if="!editingId" :size="16" />{{ editingId ? 'حفظ التعديلات' : 'إضافة معلّم' }}
      </button>
      <button v-if="editingId" type="button" class="button secondary" :disabled="busy" @click="resetForm">إلغاء</button>
    </div>
  </form>

  <details ref="zoneForm" class="zone-form">
    <summary>إضافة توقيت جديد</summary>
    <form class="room-form" @submit.prevent="submitZone">
      <label>اسم التوقيت
        <input v-model="zoneName" maxlength="80" required placeholder="مثال: دبي" :disabled="busy" />
      </label>
      <label>فرق التوقيت عن UTC
        <select v-model="zoneOffset" dir="ltr" :disabled="busy">
          <option v-for="offset in offsets" :key="offset" :value="offset">{{ formatOffset(offset) }}</option>
        </select>
      </label>
      <button type="submit" class="button secondary" :disabled="busy || !zoneName.trim()">إضافة التوقيت</button>
      <p v-if="zoneError" class="form-error" role="alert">{{ zoneError }}</p>
    </form>
    <p class="date-secondary">الفرق المضاف هنا ثابت طوال السنة. يتغيّر توقيت القاهرة تلقائيًا مع التوقيت الصيفي.</p>
  </details>

  <form v-if="leadMinutes !== null" class="room-form teacher-reminder-form" @submit.prevent="saveReminderSettings">
    <label>
      التذكير قبل الحلقة (بالدقائق)
      <input v-model.number="leadMinutes" type="number" min="1" max="1440" step="1" required :disabled="savingReminderSettings" />
    </label>
    <button type="submit" class="button secondary" :disabled="savingReminderSettings">حفظ توقيت التذكير</button>
  </form>
  <p v-if="reminderSettingsError" class="form-error" role="alert">{{ reminderSettingsError }}</p>
  <p v-if="reminderSettingsNotice" class="share-copy-status" role="status">{{ reminderSettingsNotice }}</p>

  <div class="teacher-directory-toolbar">
    <p v-if="!botConfigured" class="date-secondary">اضبط اسم مستخدم بوت تيليجرام لتفعيل روابط الدعوة.</p>
    <button type="button" class="button secondary" :disabled="busy" @click="reload(true)">
      <RefreshCw :size="15" /> تحديث القائمة
    </button>
  </div>

  <section v-if="currentInvite" class="teacher-invite" aria-label="رابط دعوة تيليجرام">
    <label class="account-form">
      رابط دعوة {{ currentInvite.teacherName }}
      <input ref="inviteField" :value="currentInvite.url" dir="ltr" readonly @focus="$event.target.select()" />
    </label>
    <p class="date-secondary">أرسل الرابط للمعلّم مباشرةً. تنتهي صلاحيته في {{ inviteDate.format(new Date(currentInvite.expiresAt)) }} بتوقيت المتصفح.</p>
    <div class="room-actions">
      <button type="button" class="button primary" @click="copyInvite"><Copy :size="16" /> نسخ الرابط</button>
      <button type="button" class="button secondary" @click="invite = null">إخفاء</button>
    </div>
  </section>

  <p v-if="notice" class="share-copy-status" role="status">{{ notice }}</p>
  <p v-if="error || loadError" class="form-error" role="alert">{{ error || loadError }}</p>
  <p v-if="loading" class="date-secondary" role="status">جارٍ تحميل المعلّمين…</p>
  <p v-else-if="!teachers.length && !loadError" class="rooms-empty">لا يوجد معلّمون مسجّلون.</p>

  <ul v-if="teachers.length" class="room-list" aria-label="قائمة المعلّمين">
    <li v-for="teacher in teachers" :key="teacher.id">
      <div v-if="confirmation?.teacherId === teacher.id" class="room-remove-confirm">
        <template v-if="confirmation.mode === 'delete'">
          <p>حذف المعلّم «{{ teacher.name }}»؟</p>
          <p class="room-remove-hint">سيبقى اسمه وتوقيت الحلقات في الجدول، ويُلغى ربط تيليجرام والدعوة.</p>
        </template>
        <p v-else>{{ teacher.telegram_linked_at ? 'فصل حساب تيليجرام عن' : 'إلغاء دعوة تيليجرام لـ' }} «{{ teacher.name }}»؟</p>
        <div class="room-actions">
          <button type="button" class="button danger" :disabled="busy" @click="applyConfirmation(teacher)">تأكيد</button>
          <button type="button" class="button secondary" :disabled="busy" @click="confirmation = null">إلغاء</button>
        </div>
      </div>
      <div v-else class="teacher-list-row">
        <div class="teacher-list-name">
          <strong>{{ teacher.name }}</strong>
          <span class="date-secondary">{{ zoneLabels.get(teacher.time_zone) ?? teacher.time_zone }}</span>
          <span :class="teacher.telegram_linked_at ? 'teacher-connected' : 'date-secondary'">
            {{ teacher.telegram_linked_at ? 'تيليجرام مرتبط' : hasPendingInvite(teacher) ? 'بانتظار تفعيل الدعوة' : 'تيليجرام غير مرتبط' }}
          </span>
        </div>
        <div class="room-actions">
          <button v-if="!teacher.telegram_linked_at && botConfigured" type="button" class="button secondary" :disabled="busy"
            :title="hasPendingInvite(teacher) ? 'إنشاء دعوة جديدة يلغي الرابط السابق' : undefined" @click="createInvite(teacher)">
            <Link2 :size="15" /> {{ hasPendingInvite(teacher) ? 'دعوة جديدة' : 'رابط دعوة' }}
          </button>
          <button v-if="teacher.telegram_linked_at || hasPendingInvite(teacher)" type="button" class="button secondary" :disabled="busy" @click="confirmChange(teacher, 'unlink')">
            <Unplug :size="15" /> {{ teacher.telegram_linked_at ? 'فصل تيليجرام' : 'إلغاء الدعوة' }}
          </button>
          <button type="button" class="button secondary" :disabled="busy" :aria-label="`تعديل ${teacher.name}`" @click="editTeacher(teacher)">
            <Pencil :size="14" /> تعديل
          </button>
          <button type="button" class="button danger" :disabled="busy" :aria-label="`حذف ${teacher.name}`" @click="confirmChange(teacher, 'delete')">
            <Trash2 :size="14" /> حذف
          </button>
        </div>
      </div>
    </li>
  </ul>
</template>
