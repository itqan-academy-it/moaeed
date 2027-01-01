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
      <button type="button" class="button primary" :disabled="busy || !canImport"
        @click="confirmImport">استيراد</button>
      <button type="button" class="button secondary" :disabled="saving" @click="closeModal">إلغاء</button>
    </div>
  </ScheduleDialog>
</template>
