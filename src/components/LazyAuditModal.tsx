import {useEffect, useState, type ComponentType} from 'react'
import {useAppStore} from '@/lib/store'

/**
 * Load the diagnostic UI only after a visitor asks for it.
 *
 * This is deliberately not a route-level React.lazy boundary. The prerenderer
 * needs every published route's markup synchronously; a lazy route can suspend
 * hydration and discard that markup. The modal is different: its closed state
 * has no server markup, and the import starts from a real user interaction.
 *
 * The loaded component is retained after close so reopening does not fetch it
 * again. While closed (or while the first chunk is loading), this wrapper
 * renders nothing in both SSR and the browser's initial render.
 */
export function LazyAuditModal() {
  const open = useAppStore((state) => state.auditOpen)
  const [Modal, setModal] = useState<ComponentType | null>(null)

  useEffect(() => {
    if (!open || Modal) return
    let cancelled = false

    void import('./AuditModal')
      .then(({AuditModal}) => {
        if (!cancelled) setModal(() => AuditModal)
      })
      .catch((error: unknown) => {
        // A failed chunk must not become an unhandled rejection. Closing and
        // reopening retries the import; the rest of the site remains usable.
        if (!cancelled) console.error('Unable to load the diagnostic dialog', error)
      })

    return () => {
      cancelled = true
    }
  }, [open, Modal])

  if (!open || !Modal) return null
  return <Modal />
}
