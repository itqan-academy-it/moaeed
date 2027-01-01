<script setup>
import { CalendarDays, LayoutDashboard, RefreshCw } from 'lucide-vue-next'
import AccountActions from '~/features/auth/components/AccountActions.vue'
import { longDate } from '#shared/utils/calendar.js'
import { useWorkspace } from '~/composables/useWorkspace.ts'

defineProps({ management: Boolean })

const { state, calendar } = useWorkspace()
const { ready, canEdit, cloudConfigured, configurationError, busy, refresh } = state
const { todayKey, today, dateCalendar } = calendar
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <NuxtLink to="/" class="brand">
        <img src="/itqan-logo.png" class="brand-mark" alt="" width="56" height="56" />
        <div class="brand-text">
          <span class="brand-name">أكاديمية إتقان</span>
          <span class="brand-caption">حلقات الرجال</span>
        </div>
      </NuxtLink>
      <nav v-if="ready && canEdit" class="management-nav" aria-label="إدارة الأكاديمية">
        <NuxtLink v-if="management" to="/">
          <CalendarDays :size="18" aria-hidden="true" /> العودة إلى الجدول
        </NuxtLink>
        <NuxtLink v-else to="/dashboard/rooms">
          <LayoutDashboard :size="18" aria-hidden="true" /> {{ cloudConfigured ? 'الإدارة' : 'إدارة الغرف' }}
        </NuxtLink>
      </nav>
      <div class="header-tools">
        <div class="header-date">
          <CalendarDays :size="16" aria-hidden="true" /> <time :datetime="todayKey">{{ longDate(today, dateCalendar)
          }}</time>
        </div>
        <button v-if="cloudConfigured && ready" type="button" class="icon-button refresh-schedule" :disabled="busy"
          aria-label="تحديث الجدول" title="تحديث الجدول" @click="refresh">
          <RefreshCw :size="17" aria-hidden="true" />
        </button>
        <AccountActions v-if="cloudConfigured && !configurationError" />
      </div>
    </div>
  </header>
</template>
