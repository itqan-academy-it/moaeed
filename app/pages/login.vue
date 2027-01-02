<script setup lang="ts">
import { ArrowRight } from 'lucide-vue-next'
import SignInForm from '~/features/auth/components/SignInForm.vue'

const access = useAccess()
</script>

<template>
  <main class="login-page">
    <SignInForm v-if="access === 'guest'" />
    <p v-else role="status">جارٍ التحميل…</p>
    <NuxtLink to="/" class="back-link">
      <ArrowRight :size="18" aria-hidden="true" />
      العودة إلى الجدول
    </NuxtLink>
  </main>
</template>

<style scoped>
.login-page {
  flex: 1;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 14px;
  padding: clamp(20px, 5vh, 64px) var(--page-gutter);
  background: radial-gradient(ellipse at top, var(--accent-soft), transparent 68%);
}
.back-link {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 44px;
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
}
.back-link:hover { text-decoration: underline; text-underline-offset: 5px; }
</style>
