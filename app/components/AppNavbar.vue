<script setup lang="ts">
import { RefreshCw } from 'lucide-vue-next'
import AccountActions from '~/features/auth/components/AccountActions.vue'
import { longDate } from '#shared/utils/calendar.js'

const { state, calendar } = useWorkspace()
const { ready, cloudConfigured, configurationError, busy, refresh } = state
const { todayKey, today, dateCalendar } = calendar
</script>

<template>
  <header class="site-header">
    <div class="navbar-inner">
      <slot />
      <NuxtLink to="/" class="navbar-brand">
        <img src="/itqan-logo.png" alt="" width="48" height="48" />
        <span>أكاديمية إتقان<small>حلقات الرجال</small></span>
      </NuxtLink>

      <div class="navbar-tools">
        <time :datetime="todayKey">{{ longDate(today, dateCalendar) }}</time>
        <button v-if="cloudConfigured && ready" type="button" class="navbar-action"
          :disabled="busy" aria-label="تحديث الجدول" title="تحديث الجدول" @click="refresh">
          <RefreshCw :size="18" aria-hidden="true" />
        </button>
        <AccountActions v-if="cloudConfigured && !configurationError" />
      </div>
    </div>
  </header>
</template>

<style>
.site-header {
  position: relative;
  isolation: isolate;
  border-block-end: 1px solid #496759;
  background: linear-gradient(110deg, var(--forest), #1b4739);
  color: var(--on-forest);
}
.site-header::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  pointer-events: none;
  background-image: linear-gradient(45deg, transparent 48%, var(--gold) 49%, var(--gold) 51%, transparent 52%),
    linear-gradient(-45deg, transparent 48%, var(--gold) 49%, var(--gold) 51%, transparent 52%),
    linear-gradient(90deg, var(--gold) 1px, transparent 1px),
    linear-gradient(var(--gold) 1px, transparent 1px);
  background-size: 27px 27px;
  mask-image: linear-gradient(to left, #000, transparent 65%);
  opacity: .09;
}


.navbar-inner {
  width: calc(100% - 2 * var(--page-gutter));
  margin-inline: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-block: 12px;
}
.navbar-brand, .navbar-tools, .navbar-action {
  display: flex;
  align-items: center;
}
.navbar-brand, .navbar-action { color: inherit; text-decoration: none; }
.navbar-brand { gap: 10px; font-size: 1.18rem; font-weight: 700; line-height: 1.35; }
.navbar-brand img { border-radius: 50%; }
.navbar-brand small { display: block; font-size: .8rem; font-weight: 400; color: var(--on-forest-muted); }
.navbar-action {
  justify-content: center;
  min-height: 44px;
  gap: 7px;
  border-radius: 10px;
  font-size: .95rem;
  font-weight: 600;
}
.navbar-tools { margin-inline-start: auto; gap: 8px; }
.navbar-tools time { color: var(--on-forest-muted); font-size: .87rem; margin-inline-end: 8px; }
.navbar-action { min-width: 44px; padding: 0 10px; background: #ffffff0a; border: 1px solid #ffffff38; }
.navbar-action:hover, .navbar-action[aria-expanded="true"] { background: #ffffff1c; }
.site-header :is(a, button):focus-visible { outline-color: var(--gold); }
@media (max-width: 860px) {
  .navbar-inner { gap: 8px; padding-block: 8px; }
  .navbar-brand img { width: 42px; height: 42px; }
}
@media (max-width: 660px) {
  .navbar-tools time { display: none; }
  .navbar-brand { font-size: 1rem; gap: 6px; }
  .navbar-tools { gap: 4px; }
}
@media (max-width: 380px) {
  .navbar-brand img { width: 34px; height: 34px; }
  .navbar-brand { font-size: .9rem; }
  .navbar-inner { gap: 4px; }
  .navbar-action { font-size: .85rem; padding-inline: 6px; }
}
</style>
