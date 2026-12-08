import { computed } from 'vue'
import { referenceItems } from '@/api/referenceLists'
import { v2 } from '@/api/v2'
import { useRead, useWrite } from '@/composables/useRequest'
import { useViewLoad } from '@/composables/useViewLoad'
import { useAuthStore } from '@/stores/auth'
import { sendProgramEvent } from '@/utils/events'

/** Read confirmed favorite IDs and keep the last confirmed state after a failed write. */
export function useProgramFavorites(surface) {
  const auth = useAuthStore()
  const favorites = useRead(async (signal) => {
    if (!auth.isRegistered) return null
    const account = auth.sessionEpoch
    const items = await referenceItems('/api/v2/me/favorites', signal)
    if (account !== auth.sessionEpoch) return null
    return new Set(items.map(({ id }) => id))
  })
  const { saving, error, run } = useWrite()
  const ready = computed(() => auth.isRegistered && favorites.data.value !== null)

  useViewLoad(favorites.load)

  function toggle(id) {
    if (!ready.value) return
    const account = auth.sessionEpoch
    const add = !favorites.data.value.has(id)
    return run(async () => {
      await v2(add ? 'PUT' : 'DELETE', `/me/favorites/${id}`)
      if (account !== auth.sessionEpoch || !favorites.data.value) return
      const next = new Set(favorites.data.value)
      if (add) next.add(id)
      else next.delete(id)
      favorites.data.value = next
      sendProgramEvent(add ? 'save' : 'unsave', id, surface)
    })
  }

  return {
    saved: (id) => (ready.value ? favorites.data.value.has(id) : null),
    saving,
    error,
    toggle,
  }
}
