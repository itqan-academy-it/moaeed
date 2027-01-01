<script setup>
import { UserRound } from 'lucide-vue-next'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const route = useRoute()
const { state } = useWorkspace()
const { user, ready, canEdit, saving, authBusy, signOut } = state
</script>

<template>
  <div class="account-actions">
    <span v-if="user && ready && !canEdit" class="viewer-status">عرض فقط</span>
    <button v-if="user" type="button" class="button account-button" :disabled="saving || authBusy"
      @click="signOut">
      <UserRound :size="17" /> تسجيل الخروج
    </button>
    <NuxtLink v-else-if="route.path !== '/login'" to="/login" class="button account-button">
      <UserRound :size="17" /> تسجيل الدخول
    </NuxtLink>
  </div>
</template>
