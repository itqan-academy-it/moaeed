import type { Ref } from 'vue'
import type { TimeZone } from '#shared/types/schedule.ts'
import { errorCode } from '../../../services/supabase.ts'
import { useCloudClient } from '../../../composables/useSupabase.ts'
import { computed, nextTick, ref, watch } from 'vue'
import { deleteTimeZone, saveTimeZone } from '../services/api.ts'
import { zonedTime } from '#shared/utils/timeZones.js'

type TimeZoneEditorProps = {
  timeZones: TimeZone[]
  usage: ReadonlyMap<string, 'sessions' | 'teachers'>
  usageError: string
  busy: boolean
  reload: () => Promise<boolean>
}

export function useTimeZoneEditor(props: TimeZoneEditorProps, saving: Ref<boolean>, reloadUsage: () => void) {
  const client = useCloudClient()
  const offsets = Array.from({ length: 105 }, (_, i) => -720 + i * 15)
  const regions = computed(() => [...new Set([
    'UTC', 'Africa/Cairo', 'Asia/Riyadh', ...props.timeZones.map(zone => zone.iana_name).filter(name => name !== null),
    ...(Intl.supportedValuesOf?.('timeZone') ?? []),
  ])].sort())
  const nameField = ref<HTMLInputElement | null>(null)
  const editing = ref<TimeZone | null>(null)
  const removingId = ref<string | null>(null)
  const name = ref('')
  const offset = ref(0)
  const region = ref('')
  const error = ref('')
  const notice = ref('')

  watch(() => props.usage, usage => {
    if (removingId.value && usage.has(removingId.value)) removingId.value = null
  })

  function changeRegion(event: Event) {
    if (!(event.target instanceof HTMLSelectElement)) return
    region.value = event.target.value
    if (region.value) offset.value = zonedTime(new Date(), { iana_name: region.value }).offset
  }

  function resetForm() {
    editing.value = null
    removingId.value = null
    name.value = ''
    offset.value = 0
    region.value = ''
    error.value = ''
    notice.value = ''
  }

  async function editZone(zone: TimeZone) {
    resetForm()
    editing.value = zone
    name.value = zone.label
    region.value = zone.iana_name ?? ''
    offset.value = zonedTime(new Date(), zone).offset
    await nextTick()
    nameField.value?.focus()
  }

  function canDelete(zone: TimeZone) {
    return !props.busy && !props.usageError && !props.usage.has(zone.id)
  }

  function confirmDelete(zone: TimeZone) {
    if (!canDelete(zone)) return
    removingId.value = zone.id
    error.value = ''
    notice.value = ''
  }

  async function changeZone(action: () => Promise<unknown>, message: string) {
    if (props.busy) return
    saving.value = true
    error.value = ''
    notice.value = ''
    try {
      await action()
      if (!removingId.value || editing.value?.id === removingId.value) resetForm()
      else removingId.value = null
      if (await props.reload()) {
        notice.value = message
      } else {
        error.value = 'تم حفظ التغيير. حدّث الجدول لعرض القائمة الجديدة.'
      }
    } catch (failure) {
      const code = errorCode(failure)
      if (code === '23503') {
        removingId.value = null
        error.value = 'لا يمكن حذف توقيت مرتبط بمعلّم أو حلقة. غيّر توقيت المعلّم أولًا.'
        reloadUsage()
      } else if (code === '23505') error.value = 'يوجد توقيت بهذا الاسم أو بهذه المنطقة الزمنية.'
      else if (code === 'PGRST116') error.value = 'تغيّر هذا التوقيت. حدّث الجدول وحاول مرة أخرى.'
      else if (code === '22023') error.value = 'المنطقة الزمنية المحدّدة غير متاحة.'
      else error.value = 'تعذّر حفظ التغيير. حاول مرة أخرى.'
    } finally {
      saving.value = false
    }
  }

  function submitZone() {
    const label = name.value.trim()
    if (!label || removingId.value) return
    const id = editing.value?.id
    const ianaName = region.value || null
    const offsetMinutes = ianaName && editing.value?.iana_name === ianaName
      ? editing.value.utc_offset_minutes : offset.value
    return changeZone(() => saveTimeZone(client, { id, label, offsetMinutes, ianaName }),
      id ? `تم تحديث توقيت ${label}.` : `تمت إضافة توقيت ${label} إلى خيارات المعلّمين ورسائل واتساب.`)
  }

  function removeZone(zone: TimeZone) {
    if (removingId.value !== zone.id || !canDelete(zone)) return
    return changeZone(() => deleteTimeZone(client, zone.id), `تم حذف توقيت ${zone.label}.`)
  }

  return {
    offsets, regions, nameField, editing, removingId, name, offset, region, error, notice,
    changeRegion, resetForm, editZone, canDelete, confirmDelete, submitZone, removeZone,
  }
}
