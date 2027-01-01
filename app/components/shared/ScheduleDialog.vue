<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
import { useWorkspace } from '~/composables/useWorkspace.ts'

defineProps({ title: String })
const { state, dialogs } = useWorkspace()
const { saving, writeError, ready, loadError } = state
const { modal, closeModal } = dialogs
const dialog = ref(null)

onMounted(() => dialog.value.showModal())
onBeforeUnmount(() => {
  if (dialog.value.open) dialog.value.close()
})
</script>

<template>
  <dialog ref="dialog" class="session-dialog" aria-labelledby="dialog-title"
    @click.self="closeModal" @cancel.prevent="closeModal" @close="dialog && closeModal()">
    <div class="dialog-content">
      <header class="dialog-header">
        <h2 id="dialog-title">{{ title }}</h2>
        <button type="button" class="icon-button" aria-label="إغلاق" :disabled="saving" @click="closeModal">
          <X :size="21" />
        </button>
      </header>
      <p v-if="modal !== 'sign-in' && (writeError || (!ready && loadError))" class="storage-error form-error"
        role="alert">{{ writeError || loadError }}</p>
      <slot />
    </div>
  </dialog>
</template>
