<script setup lang="ts">
import { Ellipsis, MailPlus, Pencil, Trash2, Unplug } from 'lucide-vue-next'
import type { DropdownMenuItem } from '@nuxt/ui'

const props = defineProps<{ name: string, items: DropdownMenuItem[], disabled: boolean }>()
const trigger = ref<HTMLButtonElement>()
const menuAnchor = ref<HTMLElement>()
const open = ref(false)
const content = {
  align: 'end' as const,
  sideOffset: 6,
  collisionPadding: 12,
}
let hovered = false
let timer: ReturnType<typeof setTimeout>

function enter(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || props.disabled) return
  clearTimeout(timer)
  if (open.value) return
  timer = setTimeout(() => {
    hovered = true
    open.value = true
  }, 180)
}

function leave() {
  clearTimeout(timer)
  if (hovered) timer = setTimeout(() => setOpen(false), 220)
}

function setOpen(value: boolean) {
  clearTimeout(timer)
  hovered = false
  open.value = value
}

// Nuxt UI portals the menu outside the trigger and doesn't forward native listeners.
watch(menuAnchor, (anchor, _, onCleanup) => {
  const panel = anchor?.closest<HTMLElement>('[role="menu"]')
  if (!panel) return
  const controller = new AbortController()
  const { signal } = controller
  panel.addEventListener('pointerenter', enter, { signal })
  panel.addEventListener('pointerleave', leave, { signal })
  panel.addEventListener('keydown', () => setOpen(open.value), { signal })
  onCleanup(() => controller.abort())
}, { flush: 'post' })

watch(() => props.disabled, disabled => {
  if (disabled) setOpen(false)
})
onUnmounted(() => clearTimeout(timer))
defineExpose({ focus: () => trigger.value?.focus() })
</script>

<template>
  <UDropdownMenu :open="open" :items="items" :disabled="disabled" :modal="false"
    :content="content" :ui="{ content: 'action-menu' }" @update:open="setOpen">
    <template #content-top><span ref="menuAnchor" hidden /></template>
    <template #edit-leading><Pencil :size="17" aria-hidden="true" /></template>
    <template #invite-leading><MailPlus :size="17" aria-hidden="true" /></template>
    <template #unlink-leading><Unplug :size="17" aria-hidden="true" /></template>
    <template #remove-leading><Trash2 :size="17" aria-hidden="true" /></template>
    <button ref="trigger" type="button" class="icon-button teacher-more"
      :aria-label="`خيارات المعلّم ${name}`" :disabled="disabled"
      @pointerenter="enter" @pointerleave="leave" @keydown="setOpen(open)">
      <Ellipsis :size="20" aria-hidden="true" />
    </button>
  </UDropdownMenu>
</template>
