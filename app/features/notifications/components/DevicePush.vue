<script setup lang="ts">
import { Bell, BellRing } from 'lucide-vue-next'
import type { useDevicePush } from '../composables/useDevicePush'

const props = defineProps<{ device: ReturnType<typeof useDevicePush> }>()

const { configured, supported, permission, busy, enabled, error, refresh, toggle } = props.device
const installed = matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true)
const needsInstall = !installed && (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
</script>

<template>
  <section class="device-push" aria-labelledby="push-title">
    <div>
      <h2 id="push-title">
        <component :is="enabled ? BellRing : Bell" :size="19" aria-hidden="true" />
        إشعارات هذا الجهاز
      </h2>
      <p v-if="needsInstall">افتح التطبيق في سفاري، ثم اختر مشاركة ← إضافة إلى الشاشة الرئيسية. افتحه من الأيقونة وسجّل الدخول لتفعيل الإشعارات.</p>
      <p v-else-if="!supported">إشعارات الويب غير متاحة في هذا المتصفح.</p>
      <p v-else-if="error" role="alert">{{ error }}</p>
      <p v-else-if="permission === 'denied'">اسمح بالإشعارات من إعدادات الموقع في المتصفح ثم عُد إلى هذه الصفحة.</p>
      <p v-else-if="!configured && !enabled">إشعارات التطبيق غير متاحة حاليًا.</p>
      <p v-else role="status">{{ enabled ? 'هذا الجهاز مسجّل لاستقبال الإشعارات.' : 'فعّل الإشعارات على كل جهاز تريد استخدامه.' }}</p>
      <p v-if="supported && !needsInstall">إذن المتصفح · {{ permission === 'granted' ? 'مسموح' : permission === 'denied' ? 'محظور' : 'لم يُمنح بعد' }}</p>
      <details v-if="!installed && !needsInstall">
        <summary>كيفية تثبيت التطبيق</summary>
        <p>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية» من قائمة المتصفح، ثم افتح التطبيق من الأيقونة.</p>
      </details>
    </div>
    <template v-if="supported && !needsInstall">
      <AppButton v-if="error || (permission === 'denied' && !enabled)" tone="secondary" :disabled="busy" @click="refresh">إعادة التحقق</AppButton>
      <AppButton v-else-if="configured || enabled" :tone="enabled ? 'secondary' : 'primary'" :disabled="busy" @click="toggle">
        {{ enabled ? 'إلغاء تسجيل الجهاز' : 'تسجيل هذا الجهاز' }}
      </AppButton>
    </template>
  </section>
</template>

<style scoped>
.device-push { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding-block: 14px; }
.device-push > div { flex: 1 1 18rem; }
h2 { display: flex; gap: 8px; align-items: center; font-size: 1.05rem; }
p, summary { font-size: .92rem; margin-block-start: 6px; color: var(--muted); }
summary { cursor: pointer; color: var(--accent); }
</style>
