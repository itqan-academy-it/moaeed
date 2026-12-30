<script setup>
import { computed, nextTick, ref } from 'vue'
import {
  BellOff, BellRing, Check, ChevronDown, Copy, Ellipsis, Globe2, Link2, Pencil, Plus,
  RefreshCw, Search, Send, Trash2, Unplug, UserRound, UsersRound, X,
} from 'lucide-vue-next'
import { normalizeName } from './calendar.js'
import { clearTeacherTelegram, deleteTeacher, issueTeacherInvite, saveTeacher } from './cloudSchedule.js'
import { defaultTeacherTimeZone, zoneOption } from './timeZones.js'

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
const initialZone = computed(() => props.timeZones.find(zone => zone.iana_name === defaultTeacherTimeZone)?.id
  ?? props.timeZones[0]?.id ?? '')
const editor = defineModel('editor', { type: Object, default: null })
const saving = defineModel('saving', { type: Boolean, required: true })
const nameField = ref(null)
const addButton = ref(null)
const editButtons = ref([])
const searchField = ref(null)
const search = ref('')
const addedId = ref(null)
const moreId = ref(null)
const confirmation = ref(null)
const invite = ref(null)
const inviteField = ref(null)
const nameError = ref('')
const error = ref('')
const notice = ref('')
const busy = computed(() => props.loading || saving.value)
const visibleTeachers = computed(() => {
  const query = normalizeName(search.value)
  const matches = props.teachers.filter(teacher => normalizeName(teacher.name).includes(query))
  const index = matches.findIndex(teacher => teacher.id === addedId.value)
  if (index > 0) matches.unshift(...matches.splice(index, 1))
  return matches
})
const alertHint = computed(() => {
  if (!editor.value?.alertsEnabled) return 'لن يتلقّى المعلّم تذكيرات بالحلقات.'
  if (editor.value.linked) return 'يتلقّى المعلّم تنبيهًا قبل الحلقة وآخر عند بدايتها، مع الموعد بتوقيته المحلي وملاحظات الحلقة.'
  if (editor.value.pending) return 'تبدأ التذكيرات بعد تفعيل المعلّم رابط الدعوة.'
  return 'بعد الحفظ، أرسل للمعلّم رابط الدعوة لتفعيل التذكيرات.'
})
const currentInvite = computed(() => {
  const teacher = props.teachers.find(teacher => teacher.id === invite.value?.teacherId)
  return teacher && !teacher.telegram_linked_at ? { ...invite.value, teacherName: teacher.name } : null
})

function hasPendingInvite(teacher) {
  return Date.parse(teacher.telegram_invite_expires_at) > Date.now()
}

async function openEditor(teacher = null) {
  resetDirectoryActions()
  nameError.value = ''
  editor.value = {
    id: teacher?.id ?? null,
    name: teacher?.name ?? '',
    timeZone: teacher?.time_zone ?? initialZone.value,
    alertsEnabled: teacher?.alerts_enabled ?? true,
    linked: Boolean(teacher?.telegram_linked_at),
    pending: Boolean(teacher && hasPendingInvite(teacher)),
  }
  await nextTick()
  nameField.value?.focus()
}

async function showDirectory(id) {
  editor.value = null
  error.value = ''
  await nextTick()
  const target = editButtons.value.find(button => button.dataset.id === id) ?? addButton.value
  target?.focus()
}

function resetDirectoryActions() {
  moreId.value = null
  confirmation.value = null
  notice.value = ''
  error.value = ''
}

function clearSearch() {
  search.value = ''
  resetDirectoryActions()
  searchField.value?.focus()
}

async function change(action, failureMessage, scheduleChanged = false) {
  if (busy.value) return
  saving.value = true
  error.value = ''
  notice.value = ''
  try {
    await action()
    await props.reload(scheduleChanged)
    return true
  } catch (failure) {
    if (failure.code === '23505' && editor.value) nameError.value = 'يوجد معلّم بهذا الاسم بالفعل.'
    else if (failure.code === '23503') {
      error.value = 'تغيّرت المناطق الزمنية. اختر توقيتًا متاحًا.'
      await props.reload(true)
    } else if (failure.code === '42501') error.value = 'هذا الحساب لا يملك صلاحية إدارة المعلّمين.'
    else error.value = failureMessage
  } finally {
    saving.value = false
  }
}

async function submitTeacher() {
  const { id, name, timeZone, alertsEnabled } = editor.value
  const nextName = name.trim()
  if (!nextName) {
    nameError.value = 'أدخل اسم المعلّم.'
    nameField.value?.focus()
    return
  }
  if (!zoneLabels.value.has(timeZone)) return
  const saved = await change(async () => {
    const teacher = await saveTeacher({ id, name: nextName, timeZone, alertsEnabled })
    if (!id) addedId.value = teacher.id
  }, 'تعذّر حفظ بيانات المعلّم. حاول مرة أخرى.', Boolean(id))
  if (!saved) {
    await nextTick()
    if (nameError.value) nameField.value?.focus()
    return
  }
  if (invite.value?.teacherId !== id) invite.value = null
  if (!id || !normalizeName(nextName).includes(normalizeName(search.value))) search.value = ''
  notice.value = id ? `تم حفظ بيانات ${nextName}.` : `تمت إضافة ${nextName}.`
  await showDirectory(id ?? addedId.value)
}

function createInvite(teacher) {
  return change(async () => {
    const { code, expires_at: expiresAt } = await issueTeacherInvite(teacher.id)
    invite.value = { teacherId: teacher.id, url: `https://t.me/${botName}?start=${code}`, expiresAt }
    confirmation.value = null
    moreId.value = null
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
  moreId.value = null
}

function applyConfirmation(teacher) {
  const remove = confirmation.value?.mode === 'delete'
  return change(async () => {
    if (remove) {
      await deleteTeacher(teacher.id)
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
  <form v-if="editor" class="teacher-form" novalidate @submit.prevent="submitTeacher" @input="error = ''">
    <div class="teacher-field-label">
      <label for="teacher-name">اسم المعلّم</label>
      <input id="teacher-name" ref="nameField" v-model="editor.name" maxlength="100" required :disabled="busy"
        placeholder="مثال: أحمد محمود" autocomplete="off" @input="nameError = ''"
        :aria-invalid="!!nameError" :aria-describedby="nameError ? 'teacher-name-error' : undefined" />
      <span v-if="nameError" id="teacher-name-error" class="form-error" role="alert">{{ nameError }}</span>
    </div>
    <label class="teacher-field-label">
      المنطقة الزمنية للمعلّم
      <span class="select-field">
        <select v-model="editor.timeZone" :disabled="busy || !timeZones.length" required>
          <option v-if="!zoneLabels.has(editor.timeZone)" disabled :value="editor.timeZone">اختر توقيتًا</option>
          <option v-for="zone in timeZones" :key="zone.id" :value="zone.id">{{ zoneLabels.get(zone.id) }}</option>
        </select>
        <ChevronDown :size="18" aria-hidden="true" />
      </span>
      <span v-if="!timeZones.length" class="form-error">أضف توقيتًا من الإعدادات أولًا.</span>
    </label>
    <label class="teacher-alert-option">
      <input v-model="editor.alertsEnabled" type="checkbox" :disabled="busy"
        aria-labelledby="teacher-alert-label" aria-describedby="teacher-alert-hint" />
      <span>
        <strong id="teacher-alert-label">تنبيهات الحلقات عبر تيليجرام</strong>
        <span id="teacher-alert-hint" class="teacher-hint">{{ alertHint }}</span>
      </span>
    </label>
    <p v-if="error || loadError" class="form-error" role="alert">{{ error || loadError }}</p>
    <div class="teacher-form-actions">
      <button type="submit" class="button primary" :disabled="busy || !zoneLabels.has(editor.timeZone)">
        <Check v-if="editor.id" :size="18" aria-hidden="true" />
        <Plus v-else :size="18" aria-hidden="true" />
        {{ saving ? 'جارٍ الحفظ…' : editor.id ? 'حفظ التعديلات' : 'إضافة المعلّم' }}
      </button>
      <button type="button" class="button secondary" :disabled="busy" @click="showDirectory(editor.id)">إلغاء</button>
    </div>
  </form>

  <div v-else class="teacher-directory">
    <div class="teacher-directory-toolbar">
      <button ref="addButton" type="button" class="button primary" :disabled="busy" @click="openEditor()">
        <Plus :size="18" aria-hidden="true" /> إضافة معلّم
      </button>
      <button type="button" class="button secondary" :disabled="busy" @click="resetDirectoryActions(); reload(true)">
        <RefreshCw :size="16" aria-hidden="true" /> تحديث القائمة
      </button>
    </div>
    <div v-if="teachers.length > 3 || search" class="staff-search" role="search" aria-label="البحث عن معلّم">
      <Search :size="18" class="staff-search-icon" aria-hidden="true" />
      <input ref="searchField" v-model="search" type="search" aria-label="البحث باسم المعلّم"
        autocomplete="off" placeholder="ابحث باسم المعلّم" @input="resetDirectoryActions" />
      <button v-if="search" type="button" class="staff-search-clear" aria-label="مسح البحث" @click="clearSearch">
        <X :size="17" aria-hidden="true" />
      </button>
    </div>
    <p v-if="!botConfigured" class="teacher-hint">اضبط اسم مستخدم بوت تيليجرام لتفعيل روابط الدعوة.</p>
    <section v-if="currentInvite" class="teacher-invite" aria-label="رابط دعوة تيليجرام">
      <label class="account-form">
        رابط دعوة {{ currentInvite.teacherName }}
        <input ref="inviteField" :value="currentInvite.url" dir="ltr" readonly @focus="$event.target.select()" />
      </label>
      <p class="teacher-hint">أرسل الرابط للمعلّم ليضغط على «بدء» في تيليجرام. تنتهي صلاحيته في {{ inviteDate.format(new Date(currentInvite.expiresAt)) }} بتوقيت المتصفح.</p>
      <div class="room-actions">
        <button type="button" class="button primary" @click="copyInvite"><Copy :size="16" /> نسخ الرابط</button>
        <button type="button" class="button secondary" @click="invite = null">إخفاء</button>
      </div>
    </section>
    <p v-if="notice" class="teacher-notice" role="status"><Check :size="17" aria-hidden="true" /> {{ notice }}</p>
    <p v-if="error || loadError" class="form-error" role="alert">{{ error || loadError }}</p>
    <p v-if="loading" class="teacher-hint" role="status">جارٍ تحميل المعلّمين…</p>
    <div v-else-if="!teachers.length && !loadError" class="teacher-empty">
      <UsersRound :size="30" aria-hidden="true" />
      <strong>لا يوجد معلّمون مسجّلون بعد</strong>
      <p class="teacher-hint">اختر «إضافة معلّم» لتسجيل أول معلّم في الأكاديمية.</p>
    </div>
    <p v-else-if="teachers.length && !visibleTeachers.length" class="teacher-hint" role="status">لا يوجد معلّم بهذا الاسم.</p>

    <ul v-if="visibleTeachers.length" class="teacher-list" aria-label="قائمة المعلّمين">
      <li v-for="teacher in visibleTeachers" :key="teacher.id">
        <div v-if="confirmation?.teacherId === teacher.id" class="teacher-confirm">
          <template v-if="confirmation.mode === 'delete'">
            <strong>حذف المعلّم «{{ teacher.name }}»؟</strong>
            <p class="teacher-hint">سيبقى اسمه وتوقيت الحلقات في الجدول، ويُلغى ربط تيليجرام والدعوة.</p>
          </template>
          <strong v-else>{{ teacher.telegram_linked_at ? 'فصل حساب تيليجرام عن' : 'إلغاء دعوة تيليجرام لـ' }} «{{ teacher.name }}»؟</strong>
          <div class="room-actions">
            <button type="button" class="button danger" :disabled="busy" @click="applyConfirmation(teacher)">
              {{ confirmation.mode === 'delete' ? 'تأكيد الحذف' : 'تأكيد' }}
            </button>
            <button type="button" class="button secondary" :disabled="busy" @click="confirmation = null">إلغاء</button>
          </div>
        </div>
        <div v-else class="teacher-list-row">
          <div class="teacher-list-heading">
            <span class="teacher-avatar"><UserRound :size="21" aria-hidden="true" /></span>
            <div class="teacher-list-name">
              <strong>{{ teacher.name }}</strong>
              <span class="teacher-hint"><Globe2 :size="14" aria-hidden="true" /> {{ zoneLabels.get(teacher.time_zone) ?? teacher.time_zone }}</span>
            </div>
            <button ref="editButtons" :data-id="teacher.id" type="button" class="button secondary teacher-edit"
              :disabled="busy" :aria-label="`تعديل ${teacher.name}`" @click="openEditor(teacher)">
              <Pencil :size="15" aria-hidden="true" /> تعديل
            </button>
            <button type="button" class="icon-button teacher-more" :aria-label="`خيارات إضافية للمعلّم ${teacher.name}`"
              :aria-expanded="moreId === teacher.id" :disabled="busy" @click="moreId = moreId === teacher.id ? null : teacher.id">
              <Ellipsis :size="20" aria-hidden="true" />
            </button>
          </div>
          <div class="teacher-status-line">
            <span :class="{ 'teacher-connected': teacher.telegram_linked_at }">
              <Send :size="15" aria-hidden="true" />
              {{ teacher.telegram_linked_at ? 'تيليجرام مرتبط' : hasPendingInvite(teacher) ? 'بانتظار تفعيل الدعوة' : 'تيليجرام غير مرتبط' }}
            </span>
            <span v-if="teacher.telegram_linked_at || !teacher.alerts_enabled" :class="{ 'alerts-paused': !teacher.alerts_enabled }">
              <BellRing v-if="teacher.alerts_enabled" :size="15" aria-hidden="true" />
              <BellOff v-else :size="15" aria-hidden="true" />
              {{ teacher.alerts_enabled ? 'التنبيهات مفعّلة' : 'التنبيهات موقوفة' }}
            </span>
            <button v-if="!teacher.telegram_linked_at && botConfigured && currentInvite?.teacherId !== teacher.id"
              type="button" class="teacher-invite-link" :disabled="busy" @click="createInvite(teacher)"
              :title="hasPendingInvite(teacher) ? 'إنشاء دعوة جديدة يلغي الرابط السابق' : undefined">
              <Link2 :size="17" aria-hidden="true" /> {{ hasPendingInvite(teacher) ? 'تجديد رابط الدعوة' : 'إنشاء رابط دعوة' }}
            </button>
          </div>
          <div v-if="moreId === teacher.id" class="room-actions teacher-extra">
            <button v-if="teacher.telegram_linked_at || hasPendingInvite(teacher)" type="button" class="button secondary"
              :disabled="busy" @click="confirmChange(teacher, 'unlink')">
              <Unplug :size="15" /> {{ teacher.telegram_linked_at ? 'فصل تيليجرام' : 'إلغاء الدعوة' }}
            </button>
            <button type="button" class="button danger" :disabled="busy" @click="confirmChange(teacher, 'delete')">
              <Trash2 :size="15" /> حذف المعلّم
            </button>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>
