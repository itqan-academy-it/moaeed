<script setup>
import { ref } from 'vue'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const { state } = useWorkspace()
const { authBusy, authError, signIn } = state
const email = ref('')
const password = ref('')

async function logIn() {
  if (await signIn(email.value.trim(), password.value)) password.value = ''
}
</script>

<template>
  <section>
    <h1>تسجيل الدخول</h1>
    <form class="account-form" @submit.prevent="logIn">
      <UFormField label="البريد الإلكتروني" name="email" required>
        <UInput v-model="email" type="email" dir="ltr" autocomplete="username" class="w-full" required />
      </UFormField>
      <UFormField label="كلمة المرور" name="password" required>
        <UInput v-model="password" type="password" dir="ltr" autocomplete="current-password" class="w-full" required />
      </UFormField>
      <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
      <AppButton type="submit" :disabled="authBusy">{{ authBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول' }}</AppButton>
    </form>
  </section>
</template>
