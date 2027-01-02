<script setup>
import { ChevronDown, LogIn, LogOut, UserRound } from 'lucide-vue-next'
import { useWorkspace } from '~/composables/useWorkspace.ts'

const route = useRoute()
const { user, teacherProfile, ready, canEdit, saving, authBusy, signOut } = useWorkspace().state
const accountItems = computed(() => [
  { type: 'label', label: user.value?.email || 'حسابي' },
  { label: 'تسجيل الخروج', class: 'action-danger', disabled: saving.value || authBusy.value, onSelect: () => signOut() },
])
</script>

<template>
  <UDropdownMenu v-if="user" :items="accountItems" :disabled="saving || authBusy"
    :content="{ align: 'end', sideOffset: 6, collisionPadding: 12 }"
    :ui="{ content: 'action-menu', label: 'account-email' }">
    <template #item-leading><LogOut :size="17" aria-hidden="true" /></template>
    <button type="button" class="navbar-action account-trigger" aria-label="قائمة الحساب">
      <UserRound :size="18" aria-hidden="true" />
      <span>{{ ready && !canEdit && !teacherProfile ? 'عرض فقط' : 'حسابي' }}</span>
      <ChevronDown :size="15" aria-hidden="true" />
    </button>
  </UDropdownMenu>
  <NuxtLink v-else-if="route.name !== 'login' && route.name !== 'invite'" to="/login" class="navbar-action">
    <LogIn :size="17" aria-hidden="true" /> تسجيل الدخول
  </NuxtLink>
</template>

<style>
.account-email {
  direction: ltr;
  overflow-wrap: anywhere;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  color: var(--muted);
  font-size: .86rem;
}
@media (max-width: 480px) {
  .account-trigger span, .account-trigger svg:last-child { display: none; }
}
</style>
