<script setup lang="ts">
import SignInForm from '~/features/auth/components/SignInForm.vue'

const access = useAccess()
</script>

<template>
  <main class="workspace route-panel login-panel">
    <NuxtLink to="/">العودة إلى الجدول</NuxtLink>
    <SignInForm v-if="access === 'guest'" />
    <p v-else role="status">جارٍ التحميل…</p>
  </main>
</template>
