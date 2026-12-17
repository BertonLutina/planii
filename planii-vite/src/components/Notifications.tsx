import { useCallback, useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, mediaUrl } from '@/lib/api'
import { toastErr } from '@/lib/ui'
import { useDialog } from '@/lib/useDialog'
import { useRealtime } from '@/lib/realtime'
import type { Notification } from '@/lib/types'
import { Ic } from './Icon'
import { useI18n } from '@/lib/i18n'
import { NotificationsMenu } from './ui/notifications-menu'

type Props = { onSettings?: () => void; onOpenProject?: (id: string) => void }

export function NotifBell({ onSettings, onOpenProject }: Props) {
  const { t: tr } = useI18n()
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const r = await api<{ notifications: Notification[]; unread: number }>('GET', '/notifications')
      setItems(r.notifications); setUnread(r.unread)
    } catch { /* silencieux */ }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [load])
  useRealtime((m) => { if (m.type === 'notif') load() })

  /* La pastille de la cloche disparaît à l'ouverture ; les points verts restent
     pour repérer les nouveautés, jusqu'à « tout marquer comme lu » ou la fermeture. */
  async function openPanel() {
    setOpen(true)
    if (unread > 0) {
      try { await api('POST', '/notifications/read'); setUnread(0) } catch { /* ignore */ }
    }
  }
  const close = () => { setOpen(false); setItems((l) => l.map((n) => ({ ...n, read: true }))) }
  async function markAllRead() {
    try {
      await api('POST', '/notifications/read')
      setUnread(0); setItems((l) => l.map((n) => ({ ...n, read: true })))
    } catch (e: any) { toastErr(e.message) }
  }
  async function clearOne(id: string) {
    try { await api('DELETE', '/notifications/' + id); setItems((l) => l.filter((n) => n.id !== id)) } catch (e: any) { toastErr(e.message) }
  }
  async function download(fileId: string, name: string) {
    try {
      const r = await api<{ url: string }>('GET', `/attachments/${fileId}/link?download=1`)
      const link = document.createElement('a')
      link.href = mediaUrl(r.url)!
      link.download = name
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (e: any) { toastErr(e.message) }
  }

  return (
    <>
      <button className="notif-btn" onClick={openPanel} aria-label={tr('notif.title')} title={tr('notif.title')}>
        <Ic name="bell" s={19} />{unread > 0 && <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <NotifDialog onClose={close}>
          {(titleId) => (
            <NotificationsMenu
              titleId={titleId}
              notifications={items}
              onMarkAllRead={markAllRead}
              onRemove={clearOne}
              onDownload={download}
              onClose={close}
              onSettings={onSettings && (() => { close(); onSettings() })}
              onOpenProject={onOpenProject && ((id) => { close(); onOpenProject(id) })}
            />
          )}
        </NotifDialog>
      )}
    </>
  )
}

/** Voile + clavier (Échap, focus piégé) ; en portail pour passer au-dessus de la navigation. */
function NotifDialog({ onClose, children }: { onClose: () => void; children: (titleId: string) => React.ReactNode }) {
  const titleId = useId()
  const ref = useDialog<HTMLDivElement>(onClose)
  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 p-2 sm:items-start sm:justify-end sm:p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="flex max-h-[calc(100dvh-16px)] w-full max-w-[520px] sm:max-h-[calc(100dvh-32px)]">
        {children(titleId)}
      </div>
    </div>,
    document.body,
  )
}
