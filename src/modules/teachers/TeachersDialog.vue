<script setup>
import { computed, ref } from 'vue'
import TeacherManager from './TeacherManager.vue'
import { useTeachers } from './useTeachers.js'
import { useWorkspace } from '../schedule/workspace.js'
import ScheduleDialog from '../schedule/ScheduleDialog.vue'

const { timeZones, saving } = useWorkspace().state
const { teachers, teachersLoading, teachersError, refreshAfterTeacherChange } = useTeachers()
const teacherEditor = ref(null)
const title = computed(() => {
  if (!teacherEditor.value) return 'إدارة المعلّمين'
  return teacherEditor.value.id ? 'تعديل بيانات المعلّم' : 'إضافة معلّم جديد'
})
</script>

<template>
  <ScheduleDialog :title="title" :class="{ 'teacher-directory-dialog': !teacherEditor }">
    <TeacherManager v-model:editor="teacherEditor" v-model:saving="saving"
      :teachers="teachers" :time-zones="timeZones"
      :loading="teachersLoading" :load-error="teachersError" :reload="refreshAfterTeacherChange" />
  </ScheduleDialog>
</template>
