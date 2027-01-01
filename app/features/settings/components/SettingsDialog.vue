<script setup>
import { computed, ref } from 'vue'
import { BellRing, Globe2 } from 'lucide-vue-next'
import ReminderSettings from '~/features/reminders/components/ReminderSettings.vue'
import TimeZoneSettings from '~/features/time-zones/components/TimeZoneSettings.vue'
import { useTeachers } from '~/features/teachers/composables/useTeachers.ts'
import { useWorkspace } from '~/composables/useWorkspace.ts'
import ScheduleDialog from '~/components/shared/ScheduleDialog.vue'

const { state, dialogs } = useWorkspace()
const { saving, timeZones, refresh, busy } = state
const { closeModal } = dialogs
const settingsSection = ref('reminders')
const showZones = computed(() => settingsSection.value === 'zones')
const { zoneUsage, teachersError, teachersLoading, refreshTeachers } = useTeachers(showZones)
</script>

<template>
  <ScheduleDialog title="الإعدادات">
    <div class="view-switch settings-switch" role="group" aria-label="أقسام الإعدادات">
      <button type="button" :aria-pressed="settingsSection === 'reminders'" :disabled="saving"
        @click="settingsSection = 'reminders'">
        <BellRing :size="17" aria-hidden="true" /> التنبيهات
      </button>
      <button type="button" :aria-pressed="settingsSection === 'zones'" :disabled="saving"
        @click="settingsSection = 'zones'">
        <Globe2 :size="17" aria-hidden="true" /> المناطق الزمنية
      </button>
    </div>
    <ReminderSettings v-show="settingsSection === 'reminders'" v-model:saving="saving" @close="closeModal" />
    <TimeZoneSettings v-show="settingsSection === 'zones'" v-model:saving="saving"
      :time-zones="timeZones" :usage="zoneUsage" :usage-error="teachersError"
      :reload="refresh" :busy="busy || teachersLoading" @reload-usage="refreshTeachers" />
  </ScheduleDialog>
</template>
