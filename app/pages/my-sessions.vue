<script setup lang="ts">
import TeacherPortal from '~/features/teacher-portal/components/TeacherPortal.vue'

const linkedTeacher = useTeacherAccess()
</script>

<template>
  <main class="workspace">
    <TeacherPortal v-if="linkedTeacher" />
    <p v-else role="status">جارٍ التحقق من حساب المعلّم…</p>
  </main>
</template>
