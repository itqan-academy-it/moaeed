<script setup lang="ts">
import { useWorkspace } from '~/composables/useWorkspace'
import { usePwa } from '../composables/usePwa'

const { state, dialogs } = useWorkspace()
const { cloudConfigured, busy, authBusy } = state
const { modal } = dialogs
const { online, installPrompt, install, update, applying, applyUpdate } = usePwa()
const route = useRoute()
const dismissed = ref(false)
const showActions = computed(() => ['/', '/my-sessions'].includes(route.path) && !modal.value && !dismissed.value)
watch(update, () => { dismissed.value = false })
</script>

<template>
  <aside v-if="!online || (showActions && (update || installPrompt))" class="pwa-notice" aria-live="polite">
    <span v-if="!online">
      {{ cloudConfigured ? 'لا يوجد اتصال بالإنترنت. يتطلب الجدول المشترك اتصالًا بالإنترنت.' : 'أنت تعمل دون اتصال على هذا الجهاز.' }}
    </span>
    <template v-else>
      <template v-if="update">
        <span>يتوفر إصدار جديد من التطبيق.</span>
        <AppButton :disabled="busy || authBusy || applying" @click="applyUpdate">تحديث الآن</AppButton>
      </template>
      <AppButton v-else @click="install">تثبيت التطبيق</AppButton>
      <AppButton tone="secondary" :disabled="applying" @click="dismissed = true">لاحقًا</AppButton>
    </template>
  </aside>
</template>

<style scoped>
.pwa-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px var(--page-gutter);
  background: var(--accent-soft);
  color: var(--forest);
}
</style>
