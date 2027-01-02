<script setup>
import { computed, nextTick, ref } from 'vue'
import {
  BellOff, BellRing, Check, Copy, Globe2, Link2, Plus,
  RefreshCw, Search, Send, UserRound, UsersRound, X,
} from 'lucide-vue-next'
import { normalizeName } from '#shared/utils/calendar.js'
import AppInvitationDialog from '~/features/teacher-invitations/components/AppInvitationDialog.vue'
import { useTeacherAccounts } from '~/features/teacher-invitations/composables/useTeacherAccounts'
import TeacherActionsMenu from './TeacherActionsMenu.vue'
import { useTeacherActions } from '../composables/useTeacherActions.ts'
import { defaultTeacherTimeZone, zoneOption } from '#shared/utils/timeZones.js'

const props = defineProps({
  teachers: { type: Array, required: true },
  timeZones: { type: Array, required: true },
  loading: { type: Boolean, required: true },
  loadError: { type: String, required: true },
  reload: { type: Function, required: true },
})

const { accounts, unavailable, status, refreshAccounts } = useTeacherAccounts(() => props.teachers)
const appTeacher = ref(null)
const accountLabels = {
  linked: 'حساب التطبيق مرتبط',
  pending: 'دعوة التطبيق قيد الانتظار',
  expired: 'انتهت دعوة التطبيق',
  none: 'حساب التطبيق غير مرتبط',
}

const inviteDate = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })
const zoneLabels = computed(() => new Map(props.timeZones.map(zone => [zone.id, zoneOption(zone)])))
const initialZone = computed(() => props.timeZones.find(zone => zone.iana_name === defaultTeacherTimeZone)?.id
  ?? props.timeZones[0]?.id ?? '')
const editor = defineModel('editor', { type: Object, default: null })
const saving = defineModel('saving', { type: Boolean, required: true })
const nameField = ref(null)
const addButton = ref(null)
const actionMenus = new Map()
const searchField = ref(null)
const search = ref('')
const {
  botConfigured, addedId, confirmation, invite, inviteField, nameError, error, notice, busy,
  persistTeacher, createInvite, confirmChange, applyConfirmation,
} = useTeacherActions(props, editor, saving)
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
  nameField.value?.inputRef?.focus()
}

async function showDirectory(id) {
  editor.value = null
  error.value = ''
  await nextTick()
  const menu = actionMenus.get(id)
  if (menu) menu.focus()
  else addButton.value?.$el.focus()
}

const zoneItems = computed(() => props.timeZones.map(zone => ({
  label: zoneLabels.value.get(zone.id), value: zone.id,
})))

function teacherActions(teacher) {
  const actions = [{ slot: 'edit', label: 'تعديل بيانات المعلّم', onSelect: () => openEditor(teacher) }]
  const account = status(teacher.id)
  if (account && account !== 'linked') {
    actions.push({
      slot: 'invite',
      label: account === 'pending' ? 'إدارة دعوة التطبيق' : 'دعوة إلى التطبيق',
      onSelect: () => { appTeacher.value = teacher },
    })
  }
  if (teacher.telegram_linked_at || hasPendingInvite(teacher)) {
    actions.push({
      slot: 'unlink',
      label: teacher.telegram_linked_at ? 'فصل تيليجرام' : 'إلغاء دعوة تيليجرام',
      onSelect: () => confirmChange(teacher, 'unlink'),
    })
  }
  actions.push({
    slot: 'remove', label: 'حذف المعلّم', color: 'error', class: 'action-danger',
    onSelect: () => confirmChange(teacher, 'delete'),
  })
  return actions
}

function resetDirectoryActions() {
  confirmation.value = null
  notice.value = ''
  error.value = ''
}

function clearSearch() {
  search.value = ''
  resetDirectoryActions()
  searchField.value?.focus()
}

async function submitTeacher() {
  const { id, name, timeZone, alertsEnabled } = editor.value
  const nextName = name.trim()
  if (!nextName) {
    nameError.value = 'أدخل اسم المعلّم.'
    nameField.value?.inputRef?.focus()
    return
  }
  if (!zoneLabels.value.has(timeZone)) return
  const saved = await persistTeacher({ id, name: nextName, timeZone, alertsEnabled })
  if (!saved) {
    await nextTick()
    if (nameError.value) nameField.value?.inputRef?.focus()
    return
  }
  if (invite.value?.teacherId !== id) invite.value = null
  if (!id || !normalizeName(nextName).includes(normalizeName(search.value))) search.value = ''
  notice.value = id ? `تم حفظ بيانات ${nextName}.` : `تمت إضافة ${nextName}.`
  await showDirectory(id ?? addedId.value)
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
</script>

<template>
  <form v-if="editor" class="teacher-form" novalidate @submit.prevent="submitTeacher" @input="error = ''">
    <div class="teacher-field-label">
      <label for="teacher-name">اسم المعلّم</label>
      <UInput class="w-full" id="teacher-name" ref="nameField" v-model="editor.name" maxlength="100" required :disabled="busy"
        placeholder="مثال: أحمد محمود" autocomplete="off" @input="nameError = ''"
        :aria-invalid="!!nameError" :aria-describedby="nameError ? 'teacher-name-error' : undefined" />
      <span v-if="nameError" id="teacher-name-error" class="form-error" role="alert">{{ nameError }}</span>
    </div>
    <label class="teacher-field-label">
      المنطقة الزمنية للمعلّم
      <AppSelect v-model="editor.timeZone" :items="zoneItems" placeholder="اختر توقيتًا"
        aria-label="المنطقة الزمنية للمعلّم" :disabled="busy || !timeZones.length" required />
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
      <AppButton type="submit" :disabled="busy || !zoneLabels.has(editor.timeZone)">
        <Check v-if="editor.id" :size="18" aria-hidden="true" />
        <Plus v-else :size="18" aria-hidden="true" />
        {{ saving ? 'جارٍ الحفظ…' : editor.id ? 'حفظ التعديلات' : 'إضافة المعلّم' }}
      </AppButton>
      <AppButton type="button" tone="secondary" :disabled="busy" @click="showDirectory(editor.id)">إلغاء</AppButton>
    </div>
  </form>

  <div v-else class="teacher-directory">
    <AppInvitationDialog v-if="appTeacher" :teacher="appTeacher" v-model:saving="saving"
      :invitation="accounts.get(appTeacher.id)?.teacher_invitations[0]"
      @close="appTeacher = null" @changed="refreshAccounts" />
    <p v-if="unavailable" role="status" class="teacher-hint">
      تعذّر تحميل حسابات التطبيق. حدّث القائمة للمحاولة مرة أخرى.
    </p>
    <div class="teacher-directory-toolbar">
      <AppButton ref="addButton" type="button" :disabled="busy" @click="openEditor()">
        <Plus :size="18" aria-hidden="true" /> إضافة معلّم
      </AppButton>
      <AppButton type="button" tone="secondary" :disabled="busy" @click="resetDirectoryActions(); reload(true)">
        <RefreshCw :size="16" aria-hidden="true" /> تحديث القائمة
      </AppButton>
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
        <AppButton type="button" @click="copyInvite"><Copy :size="16" /> نسخ الرابط</AppButton>
        <AppButton type="button" tone="secondary" @click="invite = null">إخفاء</AppButton>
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
            <p class="teacher-hint">سيبقى اسمه وتوقيت الحلقات في الجدول، وتُلغى الدعوات وروابط الحساب وتيليجرام.</p>
          </template>
          <strong v-else>{{ teacher.telegram_linked_at ? 'فصل حساب تيليجرام عن' : 'إلغاء دعوة تيليجرام لـ' }} «{{ teacher.name }}»؟</strong>
          <div class="room-actions">
            <AppButton type="button" tone="danger" :disabled="busy" @click="applyConfirmation(teacher)">
              {{ confirmation.mode === 'delete' ? 'تأكيد الحذف' : 'تأكيد' }}
            </AppButton>
            <AppButton type="button" tone="secondary" :disabled="busy" @click="confirmation = null">إلغاء</AppButton>
          </div>
        </div>
        <div v-else class="teacher-list-row">
          <div class="teacher-list-heading">
            <span class="teacher-avatar"><UserRound :size="21" aria-hidden="true" /></span>
            <div class="teacher-list-name">
              <strong>{{ teacher.name }}</strong>
              <span class="teacher-hint"><Globe2 :size="14" aria-hidden="true" /> {{ zoneLabels.get(teacher.time_zone) ?? teacher.time_zone }}</span>
            </div>
            <TeacherActionsMenu :ref="menu => menu ? actionMenus.set(teacher.id, menu) : actionMenus.delete(teacher.id)"
              :name="teacher.name" :items="teacherActions(teacher)" :disabled="busy" />
          </div>
          <div class="teacher-status-line">
            <span v-if="status(teacher.id)" :class="{ 'teacher-connected': status(teacher.id) === 'linked' }">
              <UserRound :size="15" aria-hidden="true" /> {{ accountLabels[status(teacher.id)] }}
            </span>
            <span :class="{ 'teacher-connected': teacher.telegram_linked_at }">
              <Send :size="15" aria-hidden="true" />
              {{ teacher.telegram_linked_at ? 'تيليجرام مرتبط' : hasPendingInvite(teacher) ? 'دعوة تيليجرام قيد الانتظار' : 'تيليجرام غير مرتبط' }}
            </span>
            <span v-if="teacher.telegram_linked_at || !teacher.alerts_enabled" :class="{ 'alerts-paused': !teacher.alerts_enabled }">
              <BellRing v-if="teacher.alerts_enabled" :size="15" aria-hidden="true" />
              <BellOff v-else :size="15" aria-hidden="true" />
              {{ teacher.alerts_enabled ? 'التنبيهات مفعّلة' : 'التنبيهات موقوفة' }}
            </span>
            <button v-if="!teacher.telegram_linked_at && botConfigured && currentInvite?.teacherId !== teacher.id"
              type="button" class="teacher-invite-link" :disabled="busy" @click="createInvite(teacher)"
              :title="hasPendingInvite(teacher) ? 'إنشاء دعوة جديدة يلغي الرابط السابق' : undefined">
              <Link2 :size="17" aria-hidden="true" /> {{ hasPendingInvite(teacher) ? 'تجديد دعوة تيليجرام' : 'دعوة إلى تيليجرام' }}
            </button>
          </div>
        </div>
      </li>
    </ul>
  </div>
</template>

<style src="./TeacherManager.css"></style>
