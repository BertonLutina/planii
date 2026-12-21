import { useState } from 'react'
import { api } from '@/lib/api'
import { toast, toastErr, Modal } from '@/lib/ui'
import { t as tt } from '@/lib/i18n'
import type { Appointment } from '@/lib/types'

type Status = 'sent' | 'skipped' | 'failed' | 'cooldown' | 'off'
interface Outcome { type: 'user' | 'guest'; id?: string; name?: string; email: string; status: Status }
interface Resp { sent: number; skipped: number; failed: number; cooldown: number; results: Outcome[] }

const ICON: Record<Status, string> = { sent: '✓', skipped: '⚠', failed: '✗', cooldown: '⏱', off: '✗' }

/** Renvoie l'e-mail du rendez-vous (avec le fichier .ics) à tout le monde ou seulement aux personnes choisies. */
export function ResendAppointmentMail({ a, onClose }: { a: Appointment; onClose: () => void }) {
  const [users, setUsers] = useState<Set<string>>(new Set())
  const [emails, setEmails] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Resp | null>(null)
  const guests = a.guestEmails || []
  const total = a.participants.length + guests.length
  const picked = users.size + emails.size

  const flip = (set: Set<string>, v: string, put: (s: Set<string>) => void) => { const n = new Set(set); n.has(v) ? n.delete(v) : n.add(v); put(n) }

  async function send(everyone: boolean) {
    setBusy(true)
    try {
      const r = await api<Resp>('POST', `/appointments/${a.id}/resend`, everyone ? {} : { userIds: [...users], emails: [...emails] })
      setRes(r)
      if (r.sent) toast(tt('ra.done', { n: r.sent }))
    } catch (e: any) { toastErr(e.message) } finally { setBusy(false) }
  }

  if (res) {
    return (
      <Modal title={tt('ra.title')} onClose={onClose}>
        <ul className="ra-list" aria-live="polite">
          {res.results.map((o, i) => (
            <li key={i} className={'ra-row ' + o.status}><span aria-hidden>{ICON[o.status]}</span> <b>{o.name || o.email}</b> <span className="sub">— {tt('ra.' + o.status)}</span></li>
          ))}
        </ul>
        <div className="sheet-actions"><button className="btn primary" onClick={onClose}>{tt('pd.finish')}</button></div>
      </Modal>
    )
  }
  return (
    <Modal title={tt('ra.title')} onClose={onClose}>
      <p className="sub" style={{ marginBottom: 12 }}>{tt('ra.hint', { t: a.title })}</p>
      {a.participants.length > 0 && <div className="ra-group"><b>{tt('ra.members')}</b>
        {a.participants.map((x) => (
          <label key={x.id} className="ra-pick"><input type="checkbox" checked={users.has(x.id)} onChange={() => flip(users, x.id, setUsers)} /> {x.name}</label>
        ))}</div>}
      {guests.length > 0 && <div className="ra-group"><b>{tt('ra.guests')}</b>
        {guests.map((e) => (
          <label key={e} className="ra-pick"><input type="checkbox" checked={emails.has(e)} onChange={() => flip(emails, e, setEmails)} /> {e}</label>
        ))}</div>}
      <div className="sheet-actions" style={{ flexWrap: 'wrap' }}>
        <button className="btn primary" disabled={busy || !total} onClick={() => send(true)}>{tt('ra.all', { n: total })}</button>
        <button className="btn ghost" disabled={busy || !picked} onClick={() => send(false)}>{tt('ra.sel', { n: picked })}</button>
        <button className="btn ghost" onClick={onClose}>{tt('action.cancel')}</button>
      </div>
    </Modal>
  )
}
