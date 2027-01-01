<script setup>
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, dialogs } = useWorkspace()
const { busy, saving, canImport, importLocal } = state
const { closeModal } = dialogs

async function confirmImport() {
  if (await importLocal()) closeModal()
}
</script>

<template>
  <ScheduleDialog title="استيراد الجدول المحلي">
    <p class="confirm-copy">استيراد الغرف والحلقات المحفوظة في هذا المتصفح إلى الجدول المشترك؟</p>
    <div class="dialog-actions">
      <AppButton type="button" :disabled="busy || !canImport"
        @click="confirmImport">استيراد</AppButton>
      <AppButton type="button" tone="secondary" :disabled="saving" @click="closeModal">إلغاء</AppButton>
    </div>
  </ScheduleDialog>
</template>
