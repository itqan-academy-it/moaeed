<script setup lang="ts">
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-vue-next'
import EmailLinkForm from './EmailLinkForm.vue'

const { authBusy, authError, signIn } = useWorkspace().state
const email = ref('')
const password = ref('')
const visible = ref(false)
const useLink = ref(false)

function selectMethod(link: boolean) {
  if (link === useLink.value || authBusy.value) return
  useLink.value = link
  authError.value = ''
  password.value = ''
  visible.value = false
}

async function logIn() {
  if (await signIn(email.value.trim(), password.value)) password.value = ''
}
</script>

<template>
  <section class="sign-in" aria-labelledby="login-title">
    <header>
      <h1 id="login-title">تسجيل الدخول</h1>
      <p>ادخل إلى حسابك في أكاديمية إتقان</p>
    </header>
    <div class="login-body">
      <div class="methods" role="group" aria-label="طريقة تسجيل الدخول">
        <UButton type="button" variant="ghost" :aria-pressed="!useLink" :disabled="authBusy" @click="selectMethod(false)">
          <KeyRound :size="17" aria-hidden="true" /> كلمة المرور
        </UButton>
        <UButton type="button" variant="ghost" :aria-pressed="useLink" :disabled="authBusy" @click="selectMethod(true)">
          <Mail :size="17" aria-hidden="true" /> رابط بالبريد
        </UButton>
      </div>
      <EmailLinkForm v-if="useLink" v-model:email="email" />
      <form v-else class="account-form" @submit.prevent="logIn">
        <UFormField label="البريد الإلكتروني" name="email" required>
          <UInput v-model="email" type="email" dir="ltr" autocomplete="username" placeholder="name@example.com"
            class="w-full" :disabled="authBusy" required />
        </UFormField>
        <UFormField label="كلمة المرور" name="password" required>
          <div class="password">
            <UInput v-model="password" :type="visible ? 'text' : 'password'" dir="ltr" autocomplete="current-password"
              class="w-full" :disabled="authBusy" required />
            <UButton type="button" variant="ghost" color="neutral" :disabled="authBusy"
              :aria-label="visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'" @click="visible = !visible">
              <component :is="visible ? EyeOff : Eye" :size="19" aria-hidden="true" />
            </UButton>
          </div>
        </UFormField>
        <p v-if="authError" class="form-error" role="alert">{{ authError }}</p>
        <AppButton type="submit" :disabled="authBusy">{{ authBusy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول' }}</AppButton>
      </form>
    </div>
  </section>
</template>

<style scoped>
.sign-in {
  width: min(100%, 448px);
  min-width: 0;
  background: white;
  border: 1px solid var(--line);
  border-radius: 22px;
  box-shadow: 0 16px 48px #153a3012;
  overflow-wrap: anywhere;
}
header {
  position: relative;
  overflow: hidden;
  border-radius: 21px 21px 0 0;
  background: linear-gradient(120deg, var(--forest), var(--accent));
  color: var(--on-forest);
  padding: 26px clamp(18px, 5vw, 32px);
}
header::before, header::after {
  content: '';
  position: absolute;
  left: -64px;
  top: -30px;
  width: 162px;
  height: 162px;
  border: 1px solid #ebcc9055;
  border-radius: 24px;
  transform: rotate(45deg);
}
header::after { transform: rotate(15deg); }
h1 { font-size: 1.65rem; font-weight: 700; }
header p { color: var(--on-forest-muted); margin-block-start: 4px; }
.login-body { padding: clamp(18px, 5vw, 32px); }
.methods {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 4px;
  border-radius: 13px;
  background: var(--accent-soft);
  margin-block-end: 22px;
}
.methods button, .password button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  border: 0;
  background: transparent;
  color: var(--muted);
  padding: 4px;
  border-radius: 10px;
  min-height: 44px;
  font-size: .94rem;
  font-weight: 600;
}
.methods button[aria-pressed="true"] { color: var(--forest); background: white; box-shadow: 0 2px 6px #153a301c; }
.methods button:hover, .password button:hover { color: var(--accent-hover); }
.sign-in :deep(.account-form) { gap: 18px; }
.sign-in :deep(.account-form input) { min-height: 48px; padding-inline: 13px; border-radius: 10px; }
.sign-in :deep(.account-form .primary) { justify-self: stretch; justify-content: center; min-height: 48px; }
.password { position: relative; }
.sign-in .password :deep(input) { padding-right: 48px; }
.password button { position: absolute; right: 2px; top: 2px; width: 44px; }
</style>
