<script setup lang="ts">
const styles = {
  primary: { color: 'primary', variant: 'solid' },
  secondary: { color: 'neutral', variant: 'ghost' },
  danger: { color: 'error', variant: 'soft' },
  'reset-progress': { color: 'error', variant: 'ghost' },
  'account-button': { color: 'neutral', variant: 'ghost' },
} as const

const { tone = 'primary' } = defineProps<{ tone?: keyof typeof styles }>()
</script>

<template>
  <UButton v-bind="styles[tone]" class="button" :class="tone">
    <slot />
  </UButton>
</template>
