<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { useWorkspace } from '~/composables/useWorkspace.ts'

defineProps<{ title: string }>()
const { state, dialogs } = useWorkspace()
const { saving, writeError, ready, loadError } = state
const { closeModal } = dialogs
</script>

<template>
  <UModal :open="true" :title="title" :dismissible="!saving" :transition="false"
    :ui="{ overlay: 'schedule-overlay', content: 'session-dialog', header: 'dialog-header', body: 'dialog-content' }"
    @update:open="!$event && closeModal()">
    <template #close>
      <UButton variant="ghost" color="neutral" class="icon-button" aria-label="إغلاق" :disabled="saving">
        <X :size="21" aria-hidden="true" />
      </UButton>
    </template>
    <template #body>
      <p v-if="writeError || (!ready && loadError)" class="storage-error form-error"
        role="alert">{{ writeError || loadError }}</p>
      <slot />
    </template>
  </UModal>
</template>
