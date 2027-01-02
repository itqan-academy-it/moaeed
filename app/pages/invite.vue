<script setup lang="ts">
import EmailLinkForm from '~/features/auth/components/EmailLinkForm.vue'
import { useInvitationAcceptance } from '~/features/teacher-invitations/composables/useInvitationAcceptance'

const { user, authReady, authBusy, authError, signOut, saving, teacherProfile, ready, profileUnavailable, refreshTeacherProfile } = useWorkspace().state
const { step, failure, check, accept, invitationRedirect } = useInvitationAcceptance()
</script>

<template>
  <main class="workspace route-panel login-panel">
    <h1>دعوة المعلّم</h1>
    <div class="account-form">
      <template v-if="step === 'return'">
        <p v-if="user" role="status">تم تسجيل الدخول بحساب <bdi>{{ user.email }}</bdi>. عُد إلى صفحة الدعوة المفتوحة أو افتح رابط دعوة المعلّم الأصلي في هذا المتصفح لتأكيد الربط.</p>
        <p v-else role="alert">تعذّر تسجيل الدخول. افتح دعوة المعلّم الأصلية واطلب رابط دخول جديدًا.</p>
      </template>
      <p v-else-if="step === 'invalid'" role="alert">
        الرابط غير صالح أو انتهت صلاحيته أو استُخدم من قبل. اطلب دعوة جديدة من الإدارة.
      </p>
      <template v-else-if="step === 'unavailable'">
        <p role="alert">تعذّر التحقق من الدعوة. تأكد من اتصالك بالإنترنت أو تواصل مع الإدارة.</p>
        <AppButton @click="check">إعادة المحاولة</AppButton>
      </template>
      <p v-else-if="step === 'accepted'" role="status">تم ربط حسابك بملف المعلّم بنجاح.</p>
      <p v-else-if="step === 'checking' || !authReady" role="status">جارٍ التحقق من الدعوة…</p>
      <template v-else-if="user">
        <p>هل تريد ربط ملف المعلّم بحساب <bdi>{{ user.email }}</bdi>؟</p>
        <p v-if="failure || authError" class="form-error" role="alert">{{ failure || authError }}</p>
        <AppButton :disabled="authBusy || saving" @click="accept">
          {{ saving ? 'جارٍ الربط…' : 'قبول الدعوة وربط الحساب' }}
        </AppButton>
        <AppButton tone="secondary" :disabled="authBusy || saving" @click="signOut">استخدام حساب آخر</AppButton>
      </template>
      <template v-else>
        <p>أدخل البريد الإلكتروني المخصّص للدعوة لتسجيل الدخول أو إنشاء حساب جديد.</p>
        <EmailLinkForm :invitation-redirect="invitationRedirect" />
      </template>
      <AppButton v-if="step === 'accepted' && profileUnavailable" @click="refreshTeacherProfile">إعادة تحميل حساب المعلّم</AppButton>
      <AppButton v-if="step === 'accepted' && ready && teacherProfile" to="/my-sessions">عرض حلقاتي</AppButton>
      <UButton to="/" variant="ghost" :disabled="saving" label="العودة إلى الجدول" />
    </div>
  </main>
</template>

<style scoped>
.account-form { overflow-wrap: anywhere; }
</style>
