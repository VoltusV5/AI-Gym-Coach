<template>
  <feature-page :title="t.title">
    <template #actions>
      <button class="feature-button" type="button" @click="onCreateNote">{{ t.create }}</button>
    </template>
    <RequestState
      :loading="notesStore.loading"
      :error="notesStore.error"
      :status="notesStore.status"
      :empty="items.length ? '' : t.empty"
      :retry="() => notesStore.retryNotes()"
    />

    <div class="notes-list">
      <button
        v-for="note in items"
        :key="note.id"
        type="button"
        class="note-card"
        @click="openNote(note.id)"
      >
        <p class="note-card-title">{{ note.title || t.noTitle }}</p>
        <p v-if="preview(note.body)" class="note-card-preview">{{ preview(note.body) }}</p>
        <p class="note-card-date">{{ formatDate(note.createdAt) }}</p>
      </button>
    </div>
    <button
      v-if="notesStore.offset < notesStore.total && !notesStore.error"
      type="button"
      class="feature-button secondary"
      :disabled="notesStore.loading"
      @click="notesStore.fetchNotesFromApi()"
    >
      Показать ещё
    </button>
  </feature-page>
</template>

<script setup>
defineOptions({ name: 'NotesListPage' })

import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { onIonViewWillEnter } from '@ionic/vue'
import { useNotesStore } from '@/stores/notes'
import RequestState from '@/components/ui/RequestState.vue'
import FeaturePage from '@/components/layout/FeaturePage.vue'

const t = {
  title: '\u0417\u0430\u043c\u0435\u0442\u043a\u0438',
  create: '\u0421\u043e\u0437\u0434\u0430\u0442\u044c \u0437\u0430\u043c\u0435\u0442\u043a\u0443',
  empty:
    '\u041f\u043e\u043a\u0430 \u0437\u0430\u043c\u0435\u0442\u043e\u043a \u043d\u0435\u0442. \u0421\u043e\u0437\u0434\u0430\u0439\u0442\u0435 \u043d\u043e\u0432\u0443\u044e \u0437\u0430\u043c\u0435\u0442\u043a\u0443',
  noTitle: '\u0411\u0435\u0437 \u043d\u0430\u0437\u0432\u0430\u043d\u0438\u044f',
  unknownDate:
    '\u0414\u0430\u0442\u0430 \u043d\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043d\u0430',
}

const router = useRouter()
const notesStore = useNotesStore()

onIonViewWillEnter(() => notesStore.fetchNotesFromApi(true))

const items = computed(() => notesStore.sortedNotes)

function formatDate(value) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return t.unknownDate
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function preview(body) {
  const txt = String(body ?? '').trim()
  if (!txt) return ''
  return txt.length > 110 ? `${txt.slice(0, 110)}...` : txt
}

function openNote(id) {
  router.push(`/notes/${id}`)
}

function onCreateNote() {
  const note = notesStore.createEmptyDraft()
  router.push(`/notes/${note.id}`)
}
</script>

<style scoped>
.notes-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  gap: 1rem;
}
.note-card {
  display: grid;
  gap: 0.45rem;
  align-content: start;
  text-align: start;
  margin-bottom: 0.7rem;
  padding: 1rem;
  border: 1px solid var(--sportik-border);
  border-radius: var(--sportik-radius-md);
  background: var(--sportik-surface);
  color: var(--sportik-text);
  cursor: pointer;
  overflow-wrap: anywhere;
}
.note-card:hover {
  border-color: var(--sportik-brand);
}
.note-card-title {
  font-weight: 730;
  font-size: 1.06rem;
}
.note-card-preview,
.note-card-date {
  color: var(--sportik-text-muted);
  font-size: 0.89rem;
}
</style>
