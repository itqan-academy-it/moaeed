<script setup>
import { UserRound } from 'lucide-vue-next'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const { state, dialogs } = useWorkspace()
const { user, ready, canEdit, saving, authBusy, signOut } = state
const { openModal } = dialogs
</script>

<template>
  <div class="account-actions">
    <span v-if="user && ready && !canEdit" class="viewer-status">عرض فقط</span>
    <button v-if="user" type="button" class="button account-button" :disabled="saving || authBusy"
      @click="signOut">
      <UserRound :size="17" /> تسجيل الخروج
    </button>
    <button v-else type="button" class="button account-button" @click="openModal('sign-in')">
      <UserRound :size="17" /> تسجيل الدخول
    </button>
  </div>
</template>
