<script setup lang="ts">
import { accessRedirect } from '~/features/auth/access'

const route = useRoute()
const access = useAccess()
const { authError, writeError, loadError } = useWorkspace().state
const allowed = computed(() => access.value !== 'pending' && !accessRedirect(route.path, access.value))
</script>

<template>
  <main class="workspace management-page">
    <div class="management-content">
      <p v-if="authError || writeError || loadError" class="form-error" role="alert">
        {{ authError || writeError || loadError }}
      </p>
      <slot v-if="allowed" />
      <p v-else role="status">جارٍ التحميل…</p>
    </div>
  </main>
</template>

<style>
.management-page { display: flex; flex-direction: column; }
.management-content {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--line);
  background: white;
  border-radius: 16px;
}
.management-content { padding: clamp(14px, 2.6vw, 32px); container-type: inline-size; }
.management-content h1 { margin-block-end: 18px; color: var(--forest); font-size: clamp(1.25rem, 3vw, 1.6rem); }
.management-content > .form-error { margin-block-end: 12px; }
</style>
