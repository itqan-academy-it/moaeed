<script setup>
import { ref } from 'vue'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, dialogs } = useWorkspace()
const { authBusy, authError, signIn } = state
const { modal, closeModal } = dialogs
const email = ref('')
const password = ref('')

async function logIn() {
  if (await signIn(email.value.trim(), password.value) && modal.value === 'sign-in') closeModal()
}
</script>

<template>
  <ScheduleDialog title="تسجيل الدخول">
    <form class="account-form" @submit.prevent="logIn">
      <label>البريد الإلكتروني<input v-model="email" type="email" dir="ltr" autocomplete="username"
          required /></label>
      <label>كلمة المرور<input v-model="password" type="password" dir="ltr" autocomplete="current-password"
          required /></label>
      <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
      <button type="submit" class="button primary" :disabled="authBusy">{{ authBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول' }}</button>
    </form>
  </ScheduleDialog>
</template>
