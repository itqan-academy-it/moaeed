import { useCloudClient } from '../../shared/supabase.ts'
import { computed, onMounted, ref, watch } from 'vue'
import { readTeacherReminderSettings, saveTeacherReminderLead } from './api.ts'

export function useReminderSettings(saving) {
  const client = useCloudClient()
  const loading = ref(true)
  const savedMinutes = ref(null)
  const minutes = ref(null)
  const error = ref('')
  const saved = ref(false)
  const valid = computed(() => Number.isInteger(minutes.value) && minutes.value >= 1 && minutes.value <= 1440)
  const canSave = computed(() => !saving.value && valid.value && minutes.value !== savedMinutes.value)

  watch(minutes, () => {
    error.value = ''
    saved.value = false
  })

  async function loadSettings() {
    loading.value = true
    error.value = ''
    try {
      const settings = await readTeacherReminderSettings(client)
      savedMinutes.value = minutes.value = settings.lead_minutes
    } catch {
      error.value = 'تعذّر تحميل إعدادات التنبيهات.'
    } finally {
      loading.value = false
    }
  }

  async function saveSettings() {
    if (!canSave.value) return
    saving.value = true
    error.value = ''
    try {
      const settings = await saveTeacherReminderLead(client, minutes.value)
      savedMinutes.value = settings.lead_minutes
      saved.value = true
    } catch {
      error.value = 'تعذّر حفظ الإعدادات. حاول مرة أخرى.'
    } finally {
      saving.value = false
    }
  }

  onMounted(loadSettings)

  return {
    loading, savedMinutes, minutes, error, saved, valid, canSave, loadSettings, saveSettings,
  }
}
