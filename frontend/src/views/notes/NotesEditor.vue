<template>
  <feature-page title="Заметка" back="/notes">
    <request-state
      :loading="loadingNote"
      :error="ready ? '' : notesStore.error"
      :status="notesStore.status"
      :retry="openNote"
      :empty="missing ? 'Запись не найдена. Откройте заметку из списка.' : ''"
    />
    <form v-if="ready" class="feature-card note-form" @submit.prevent="saveNote">
      <label
        >Название
        <input
          v-model="title"
          :disabled="saving"
          :placeholder="t.titlePlaceholder"
          maxlength="120"
        />
      </label>
      <label
        >Текст
        <textarea
          v-model="body"
          :disabled="saving"
          :placeholder="t.bodyPlaceholder"
          rows="12"
        ></textarea>
      </label>
      <p class="feature-muted">{{ t.created }}: {{ createdAtLabel }}</p>
      <request-state :error="error" :status="status" />
      <button type="submit" class="feature-button" :disabled="saving">{{ t.save }}</button>
    </form>
  </feature-page>
</template>

<script setup>
defineOptions({ name: 'NotesEditorPage' })

import { computed, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { toastController } from '@ionic/vue'
import RequestState from '@/components/ui/RequestState.vue'
import { useWrite } from '@/composables/useRequest'
import FeaturePage from '@/components/layout/FeaturePage.vue'
import { useNotesStore } from '@/stores/notes'

const t = {
  titlePlaceholder: 'Название заметки...',
  bodyPlaceholder: 'Начните писать здесь...',
  created: 'Создано',
  save: 'Сохранить',
  unknown: 'неизвестно',
  saved: 'Заметка сохранена',
}

const route = useRoute()
const router = useRouter()
const notesStore = useNotesStore()

const { saving, error, status, run } = useWrite()
const title = ref('')
const body = ref('')
const createdAt = ref('')
const initial = ref({ title: '', body: '' })
const ready = ref(false)
const loadingNote = ref(false)
const missing = ref(false)
const noteId = computed(() => String(route.params.id ?? ''))
const dirty = computed(
  () => title.value !== initial.value.title || body.value !== initial.value.body,
)
onBeforeRouteLeave(
  () => !dirty.value || window.confirm('Уйти из заметки без сохранения изменений?'),
)

async function openNote() {
  const id = noteId.value
  notesStore.hydrate()
  let note = notesStore.noteById(id)
  if (!note && /^\d+$/.test(id)) {
    loadingNote.value = true
    missing.value = false
    await notesStore.fetchNotesFromApi(true)
    while (
      noteId.value === id &&
      !notesStore.noteById(id) &&
      !notesStore.error &&
      notesStore.offset < notesStore.total
    ) {
      const offset = notesStore.offset
      await notesStore.fetchNotesFromApi()
      if (notesStore.offset <= offset) break
    }
    loadingNote.value = false
    if (noteId.value !== id) return
    note = notesStore.noteById(id)
    if (!note) {
      missing.value = !notesStore.error
      return
    }
  }
  const displayed = note ?? notesStore.upsertNote(id, '', '')
  title.value = note?.title || ''
  body.value = note?.body || ''
  initial.value = { title: title.value, body: body.value }
  createdAt.value = displayed?.createdAt || new Date().toISOString()
  ready.value = true
}
onMounted(openNote)

const createdAtLabel = computed(() => {
  const d = new Date(createdAt.value)
  if (Number.isNaN(d.getTime())) return t.unknown
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
})

/** Persist the edit once and stay on the form if the server does not confirm. */
function saveNote() {
  if (!ready.value) return
  return run(async () => {
    await notesStore.saveNoteWithApi(noteId.value, title.value, body.value)
    initial.value = { title: title.value, body: body.value }
    await router.push('/notes')
    const toast = await toastController.create({
      message: t.saved,
      duration: 1300,
      color: 'success',
    })
    await toast.present()
  })
}
</script>

<style scoped>
.note-form {
  max-width: 54rem;
}
.note-form textarea {
  min-height: 14rem;
}
</style>
