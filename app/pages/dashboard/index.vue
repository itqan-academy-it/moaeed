<script setup lang="ts">
definePageMeta({ layout: 'dashboard' })

const { sessions, roomOptions, canManageTeachers } = useWorkspace().state
</script>

<template>
  <section>
    <h1>لوحة الإدارة</h1>
    <div class="dashboard-links">
      <NuxtLink class="button secondary" to="/">الحلقات ({{ sessions.length }})</NuxtLink>
      <NuxtLink class="button secondary" to="/dashboard/rooms">إدارة الغرف ({{ roomOptions.length }})</NuxtLink>
      <NuxtLink v-if="canManageTeachers" class="button secondary" to="/dashboard/teachers">إدارة المعلّمين</NuxtLink>
      <NuxtLink v-if="canManageTeachers" class="button secondary" to="/dashboard/settings">الإعدادات</NuxtLink>
    </div>
  </section>
</template>
