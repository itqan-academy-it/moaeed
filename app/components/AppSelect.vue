<script setup lang="ts">
import { Check, ChevronDown } from 'lucide-vue-next'

type Value = string | number | null
type Option = { label: string, value: Value, disabled?: boolean }
const props = defineProps<{ items: Option[] }>()
const model = defineModel<Value>({ required: true })

// Reka reserves the empty string for clearing a select. Keep null, '' and numbers distinct.
const keyOf = (value: Value) => JSON.stringify(value)
const options = computed(() => props.items.map(item => ({ ...item, value: keyOf(item.value) })))
function select(key: string) {
  const item = props.items.find(option => keyOf(option.value) === key)
  if (item && !item.disabled) model.value = item.value
}
</script>

<template>
  <USelect :model-value="keyOf(model)" :items="options" class="app-select" variant="none"
    :selected-icon="Check" :ui="{ content: 'app-select-menu' }" @update:model-value="select">
    <template v-if="$slots.leading" #leading><slot name="leading" /></template>
    <template #trailing><ChevronDown :size="16" aria-hidden="true" /></template>
  </USelect>
</template>

<style>
.app-select {
  width: 100%;
  min-width: 0;
  min-height: 44px;
  border: 1px solid var(--accent-line);
  border-radius: 8px;
  background: white;
  color: var(--forest);
  font-size: 1rem;
  font-weight: 400;
  text-align: start;
}
.app-select:hover, .app-select[aria-expanded="true"] { border-color: var(--accent); }
.app-select-menu { z-index: 60; max-width: calc(100vw - 24px); background: white; color: var(--forest); }
.app-select-menu [role="option"] { min-height: 40px; }
.app-select-menu [data-highlighted] { background: var(--accent-soft); }
</style>
