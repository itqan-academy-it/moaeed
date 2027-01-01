<script setup>
import { CalendarDays, DoorOpen, RefreshCw, Settings, UsersRound } from 'lucide-vue-next'
import AccountActions from '../auth/AccountActions.vue'
import itqanLogo from '../../assets/itqan-logo.png'
import { longDate } from '../../shared/calendar.js'
import { useWorkspace } from './workspace.js'

const { state, calendar, dialogs } = useWorkspace()
const { ready, canEdit, canManageTeachers, cloudConfigured, configurationError, busy, refresh } = state
const { todayKey, today, dateCalendar } = calendar
const { openModal } = dialogs
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <div class="brand">
        <img :src="itqanLogo" class="brand-mark" alt="" width="56" height="56" />
        <div class="brand-text">
          <span class="brand-name">أكاديمية إتقان</span>
          <span class="brand-caption">حلقات الرجال</span>
        </div>
      </div>
      <nav v-if="ready && canEdit" class="management-nav" aria-label="إدارة الأكاديمية">
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('teachers')">
          <UsersRound :size="18" aria-hidden="true" /> إدارة المعلّمين
        </button>
        <button type="button" aria-haspopup="dialog" @click="openModal('rooms')">
          <DoorOpen :size="18" aria-hidden="true" /> إدارة الغرف
        </button>
        <button v-if="canManageTeachers" type="button" aria-haspopup="dialog" @click="openModal('settings')">
          <Settings :size="18" aria-hidden="true" /> الإعدادات
        </button>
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
