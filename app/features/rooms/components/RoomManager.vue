<script setup>
import { nextTick, ref } from 'vue'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'

const props = defineProps({
  rooms: { type: Array, required: true },
  sessionCounts: { type: Map, required: true },
  busy: { type: Boolean, default: false },
  addRoom: { type: Function, required: true },
  renameRoom: { type: Function, required: true },
  deleteRoom: { type: Function, required: true },
})

const name = ref('')
const editingRoom = ref(null)
const removingRoom = ref(null)
const error = ref('')
const nameInput = ref(null)

function resetForm() {
  name.value = ''
  editingRoom.value = null
  error.value = ''
}

async function startRename(room) {
  removingRoom.value = null
  editingRoom.value = room
  name.value = room
  error.value = ''
  await nextTick()
  nameInput.value?.inputRef?.focus()
}

async function saveRoom() {
  if (props.busy) return
  const nextName = name.value.trim()
  if (!nextName) {
    error.value = 'أدخل اسم الغرفة.'
    return
  }

  const duplicate = props.rooms.some(room => room !== editingRoom.value && room.toLowerCase() === nextName.toLowerCase())
  if (duplicate) {
    error.value = 'توجد غرفة بهذا الاسم بالفعل.'
    return
  }

  const previous = editingRoom.value
  const saved = previous === null ? await props.addRoom(nextName)
    : nextName === previous || await props.renameRoom(previous, nextName)
  if (saved) resetForm()
}

async function removeRoom(room) {
  if (props.busy || !await props.deleteRoom(room)) return
  if (editingRoom.value === room) resetForm()
  removingRoom.value = null
}
</script>

<template>
  <form class="room-form" @submit.prevent="saveRoom">
    <label>
      {{ editingRoom ? 'تعديل اسم الغرفة' : 'اسم الغرفة الجديدة' }}
      <UInput class="w-full" ref="nameInput" v-model="name" maxlength="100" placeholder="مثال: قاعة ٣٠١" :disabled="busy" required @input="error = ''" />
    </label>
    <div class="room-actions">
      <AppButton type="submit" :disabled="busy">
        <Plus v-if="!editingRoom" :size="16" />{{ editingRoom ? 'حفظ الاسم' : 'إضافة غرفة' }}
      </AppButton>
      <AppButton v-if="editingRoom" type="button" tone="secondary" :disabled="busy" @click="resetForm">إلغاء</AppButton>
    </div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
  </form>

  <p v-if="!rooms.length" class="rooms-empty">لا توجد غرف.</p>
  <ul v-else class="room-list" aria-label="الغرف المتاحة">
    <li v-for="room in rooms" :key="room">
      <div v-if="removingRoom === room" class="room-remove-confirm">
        <p>حذف غرفة «{{ room }}»؟</p>
        <p v-if="sessionCounts.has(room)" class="room-remove-hint">ستظهر الحلقات المرتبطة بها ضمن «بدون غرفة».</p>
        <div class="room-actions">
          <AppButton type="button" tone="danger" :disabled="busy" @click="removeRoom(room)">حذف الغرفة</AppButton>
          <AppButton type="button" tone="secondary" :disabled="busy" @click="removingRoom = null">إلغاء</AppButton>
        </div>
      </div>
      <div v-else class="room-list-row">
        <span>
          {{ room }}
          <small>عدد الحلقات المرتبطة {{ sessionCounts.get(room) ?? 0 }}</small>
        </span>
        <div class="room-actions">
          <AppButton type="button" tone="secondary" :disabled="busy" :aria-label="`تعديل ${room}`" @click="startRename(room)"><Pencil :size="14" /> تعديل</AppButton>
          <AppButton type="button" tone="danger" :disabled="busy" :aria-label="`حذف ${room}`" @click="removingRoom = room"><Trash2 :size="14" /> حذف</AppButton>
        </div>
      </div>
    </li>
  </ul>
</template>
