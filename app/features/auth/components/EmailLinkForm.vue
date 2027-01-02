<script setup lang="ts">
const props = defineProps<{ invitationRedirect?: () => string }>()
const { authBusy, authError, requestEmailLink } = useWorkspace().state
const email = defineModel<string>('email', { default: '' })
const sentTo = ref('')
const cooldown = ref(0)
let disposed = false
let timer: ReturnType<typeof setInterval>

function changeEmail() {
  sentTo.value = ''
  authError.value = ''
}

async function sendLink() {
  const address = email.value.trim()
  if (!address || authBusy.value || cooldown.value) return
  const redirect = props.invitationRedirect?.() ?? new URL('/login', window.location.origin).href
  if (!await requestEmailLink(address, !!props.invitationRedirect, redirect)) return
  if (disposed) return
  sentTo.value = address
  cooldown.value = 60
  timer = setInterval(() => {
    if (--cooldown.value <= 0) clearInterval(timer)
  }, 1000)
}

onUnmounted(() => {
  disposed = true
  clearInterval(timer)
})
</script>

<template>
  <form v-if="!sentTo" class="account-form" @submit.prevent="sendLink">
    <UFormField label="البريد الإلكتروني" name="email" required>
      <UInput v-model="email" type="email" placeholder="name@example.com" autocomplete="email" dir="ltr" class="w-full" :disabled="authBusy" required />
    </UFormField>
    <AppButton type="submit" :disabled="authBusy || cooldown > 0">
      {{ cooldown ? `إعادة الإرسال بعد ${cooldown} ث` : 'إرسال رابط الدخول' }}
    </AppButton>
  </form>
  <div v-else class="account-form">
    <p role="status">تحقّق من بريدك <bdi>{{ sentTo }}</bdi> وافتح رابط تسجيل الدخول في هذا المتصفح.</p>
    <p v-if="invitationRedirect">اترك هذه الصفحة مفتوحة حتى تؤكّد ربط الحساب. إذا فتح الرابط متصفحًا آخر، افتح دعوة المعلّم الأصلية فيه بعد تسجيل الدخول.</p>
    <AppButton type="button" tone="secondary" :disabled="authBusy" @click="changeEmail">تغيير البريد</AppButton>
    <AppButton type="button" tone="secondary" :disabled="authBusy || cooldown > 0" @click="sendLink">
      {{ cooldown ? `إعادة الإرسال بعد ${cooldown} ث` : 'إعادة إرسال الرابط' }}
    </AppButton>
  </div>
  <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
</template>
