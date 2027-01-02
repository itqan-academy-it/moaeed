<script setup lang="ts">
import { Bell, ChevronDown } from 'lucide-vue-next'
import DevicePush from './DevicePush.vue'
import { useDevicePush } from '../composables/useDevicePush'

const device = useDevicePush()
const { busy, refresh } = device
const { settings, error, setChannel, removeDevice } = device.preferences
const pending = ref<string>()
const date = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })

async function confirmRemoval(id: string) {
  pending.value = undefined
  await removeDevice(id)
}
</script>

<template>
  <details class="preferences" @toggle="pending = undefined">
    <summary>
      <Bell :size="18" aria-hidden="true" />
      إعدادات الإشعارات
      <ChevronDown class="chevron" :size="18" aria-hidden="true" />
    </summary>
    <div v-if="error" class="row">
      <p role="alert" class="form-error">{{ error }}</p>
      <AppButton tone="secondary" :disabled="busy" @click="refresh">إعادة المحاولة</AppButton>
    </div>
    <template v-if="settings">
      <p v-if="!settings.alerts_enabled" role="status">أوقفت الإدارة التذكيرات. ستُطبّق اختياراتك عند استئنافها.</p>
      <div class="row">
        <div>
          <strong>تيليجرام</strong>
          <p>{{ settings.telegram_linked ? 'الحساب مرتبط' : 'الحساب غير مرتبط. اطلب رابط الربط من الإدارة.' }}</p>
        </div>
        <USwitch aria-label="تذكيرات تيليجرام" :model-value="settings.telegram" :disabled="busy"
          @update:model-value="setChannel('telegram', $event)" />
      </div>
      <div class="row">
        <div>
          <strong>إشعارات التطبيق</strong>
          <p>{{ settings.push ? 'تشمل جميع الأجهزة المسجّلة.' : 'متوقفة على جميع الأجهزة. تبقى الأجهزة مسجّلة.' }}</p>
        </div>
        <USwitch aria-label="إشعارات التطبيق على جميع الأجهزة" :model-value="settings.push" :disabled="busy"
          @update:model-value="setChannel('push', $event)" />
      </div>
      <DevicePush :device="device" />
      <h3>الأجهزة المسجّلة ({{ settings.devices.length }})</h3>
      <p v-if="!settings.devices.length">لم تسجّل أي جهاز بعد.</p>
      <ul>
        <li v-for="item in settings.devices" :key="item.id" class="row">
          <div>
            <strong><bdi>{{ item.device_name }}</bdi></strong>
            <span v-if="item.id === settings.current_device"> · هذا الجهاز</span>
            <p>تاريخ التسجيل · {{ date.format(new Date(item.created_at)) }}</p>
          </div>
          <template v-if="item.id !== settings.current_device">
            <div v-if="pending === item.id">
              <p>إيقاف الإشعارات على هذا الجهاز وإزالته؟</p>
              <AppButton tone="danger" :disabled="busy" @click="confirmRemoval(item.id)">تأكيد الإزالة</AppButton>
              <AppButton tone="secondary" @click="pending = undefined">إلغاء</AppButton>
            </div>
            <AppButton v-else tone="secondary" :disabled="busy" @click="pending = item.id">إزالة</AppButton>
          </template>
        </li>
      </ul>
    </template>
    <p v-else-if="busy" role="status">جارٍ تحميل الإعدادات…</p>
  </details>
</template>

<style scoped>
.preferences { margin-block: 16px; padding-inline: 16px; background: white; border: 1px solid var(--accent-line); border-radius: 14px; }
.preferences[open] { padding-block-end: 12px; }
summary, .row { display: flex; align-items: center; gap: 10px; padding-block: 14px; }
summary { cursor: pointer; font-weight: 700; }
summary::-webkit-details-marker { display: none; }
.chevron { margin-inline-start: auto; }
[open] .chevron { transform: rotate(180deg); }
.row { justify-content: space-between; flex-wrap: wrap; border-block-start: 1px solid var(--accent-line); }
.row > div:first-child { flex: 1 1 12rem; }
h3 { padding-block: 10px; font-weight: 700; }
p:not(.form-error) { font-size: .92rem; color: var(--muted); }
</style>
