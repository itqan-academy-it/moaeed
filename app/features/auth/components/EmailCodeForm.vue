<script setup lang="ts">
const props = defineProps<{ registration?: boolean }>()
const { authBusy, authError, requestEmailCode, verifyEmailCode } = useWorkspace().state
const email = defineModel<string>('email', { default: '' })
const token = ref('')
const sentTo = ref('')
const cooldown = ref(0)
let disposed = false
let timer: ReturnType<typeof setInterval>

function changeEmail() {
  sentTo.value = ''
  token.value = ''
  authError.value = ''
}

async function sendCode() {
  const address = email.value.trim()
  if (!address || authBusy.value || cooldown.value) return
  if (!await requestEmailCode(address, !!props.registration)) return
  if (disposed) return
  sentTo.value = address
  token.value = ''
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
  <form v-if="!sentTo" class="account-form" @submit.prevent="sendCode">
    <UFormField label="البريد الإلكتروني" name="email" required>
      <UInput v-model="email" type="email" placeholder="name@example.com" autocomplete="email" dir="ltr" class="w-full" :disabled="authBusy" required />
    </UFormField>
    <AppButton type="submit" :disabled="authBusy || cooldown > 0">
      {{ cooldown ? `إعادة الإرسال بعد ${cooldown} ث` : 'إرسال رمز الدخول' }}
    </AppButton>
  </form>
  <form v-else class="account-form" @submit.prevent="verifyEmailCode(sentTo, token.trim())">
    <p role="status">أدخل الرمز المرسل إلى <bdi>{{ sentTo }}</bdi></p>
    <UFormField label="رمز الدخول" name="token" required>
      <UInput v-model="token" dir="ltr" class="w-full" inputmode="numeric" autocomplete="one-time-code"
        pattern="[0-9]+" :disabled="authBusy" required autofocus />
    </UFormField>
    <div class="room-actions">
      <AppButton type="submit" :disabled="authBusy">تأكيد الرمز</AppButton>
      <AppButton type="button" tone="secondary" :disabled="authBusy" @click="changeEmail">تغيير البريد</AppButton>
    </div>
    <AppButton type="button" tone="secondary" :disabled="authBusy || cooldown > 0" @click="sendCode">
      {{ cooldown ? `إعادة الإرسال بعد ${cooldown} ث` : 'إعادة إرسال الرمز' }}
    </AppButton>
  </form>
  <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
</template>
