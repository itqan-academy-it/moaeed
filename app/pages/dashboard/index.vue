<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

const { sessions, roomOptions, canManageTeachers } = useWorkspace().state
</script>

<template>
  <section>
    <h1>لوحة الإدارة</h1>
    <div class="dashboard-links">
      <AppButton tone="secondary" to="/">الحلقات ({{ sessions.length }})</AppButton>
      <AppButton tone="secondary" to="/dashboard/rooms">إدارة الغرف ({{ roomOptions.length }})</AppButton>
      <AppButton v-if="canManageTeachers" tone="secondary" to="/dashboard/teachers">إدارة المعلّمين</AppButton>
      <AppButton v-if="canManageTeachers" tone="secondary" to="/dashboard/settings">الإعدادات</AppButton>
    </div>
  </section>
</template>
