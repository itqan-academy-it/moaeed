<script setup lang="ts">
import { Copy, X } from 'lucide-vue-next'
import { useCloudClient } from '~/composables/useSupabase'
import { issueAppInvite, revokeAppInvite } from '../services/api'

const props = defineProps<{
  teacher: { id: string, name: string }
  invitation?: { id: string, email: string | null, expires_at: string }
}>()
const emit = defineEmits<{ close: [], changed: [] }>()
const saving = defineModel<boolean>('saving', { required: true })
const client = useCloudClient()
const email = ref(props.invitation?.email ?? '')
const link = ref<Awaited<ReturnType<typeof issueAppInvite>>>()
const field = ref<HTMLInputElement>()
const error = ref('')
const copied = ref(false)
const pending = computed(() => props.invitation && Date.parse(props.invitation.expires_at) > Date.now())
const date = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })

async function submit(revoke = false) {
  if (saving.value) return
  saving.value = true
  error.value = ''
  try {
    const id = link.value?.id ?? props.invitation?.id
    if (revoke && id) {
      await revokeAppInvite(client, id)
      emit('close')
    } else if (!revoke) {
      link.value = await issueAppInvite(client, props.teacher.id, email.value)
      await nextTick()
      field.value?.select()
    }
    emit('changed')
  } catch {
    error.value = 'تعذّر تحديث الدعوة. حدّث قائمة المعلّمين وتحقق من حالة الحساب.'
  } finally {
    saving.value = false
  }
}

async function copyLink() {
  if (!link.value) return
  error.value = ''
  try {
    await navigator.clipboard.writeText(link.value.url)
    copied.value = true
  } catch {
    field.value?.select()
    error.value = 'انسخ الرابط المحدد يدويًا.'
  }
}
</script>

<template>
  <UModal :open="true" :dismissible="!saving" :title="'دعوة ' + teacher.name + ' إلى التطبيق'"
    :ui="{ content: 'session-dialog', overlay: 'schedule-overlay', header: 'dialog-header', body: 'dialog-content' }"
    @update:open="!$event && !saving && emit('close')">
    <template #close>
      <button type="button" class="icon-button" aria-label="إغلاق" :disabled="saving"><X :size="20" /></button>
    </template>
    <template #body>
      <div v-if="link" class="account-form">
        <p>انسخ الرابط الآن، فلن يظهر بعد إغلاق النافذة. شاركه مع المعلّم فقط.</p>
        <input ref="field" readonly dir="ltr" aria-label="رابط دعوة التطبيق" :value="link.url" @focus="field?.select()" />
        <p class="teacher-hint">صالح حتى {{ date.format(new Date(link.expiresAt)) }}</p>
        <div class="invite-actions">
          <AppButton type="button" :disabled="saving" @click="copyLink">
            <Copy :size="16" /> {{ copied ? 'تم النسخ' : 'نسخ الرابط' }}
          </AppButton>
          <AppButton type="button" tone="danger" :disabled="saving" @click="submit(true)">إلغاء الدعوة</AppButton>
        </div>
      </div>
      <form v-else class="account-form" @submit.prevent="submit()">
        <p v-if="pending && invitation">الدعوة سارية حتى {{ date.format(new Date(invitation.expires_at)) }}. التجديد يلغي الرابط السابق.</p>
        <p v-else>الرابط صالح لمرة واحدة لمدة سبعة أيام.</p>
        <UFormField label="البريد الإلكتروني للمعلّم (اختياري)" name="email">
          <UInput v-model="email" class="w-full" type="email" dir="ltr" maxlength="254" :disabled="saving" />
        </UFormField>
        <p class="teacher-hint">{{ email.trim() ? 'يجب تسجيل الدخول بهذا البريد وتأكيده.' : 'بدون تحديد بريد، يمكن لأي شخص لديه الرابط وحساب مؤكّد قبوله.' }}</p>
        <div class="invite-actions">
          <AppButton type="submit" :disabled="saving">{{ pending ? 'تجديد الرابط' : 'إنشاء رابط الدعوة' }}</AppButton>
          <AppButton v-if="pending" type="button" tone="danger" :disabled="saving" @click="submit(true)">إلغاء الدعوة</AppButton>
        </div>
      </form>
      <p v-if="error" role="alert" class="form-error">{{ error }}</p>
    </template>
  </UModal>
</template>

<style scoped>
.account-form { grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }
.invite-actions { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 520px) {
  .invite-actions { display: grid; }
  .invite-actions :deep(.button) { justify-content: center; }
}
</style>
