import { API, getTok } from '@/lib/api'
import { googleCalendarUrl, outlookCalendarUrl } from '@/lib/calendar'
import { t as tt } from '@/lib/i18n'
import { Modal, toast, toastErr } from '@/lib/ui'
import type { Appointment } from '@/lib/types'

/* Fenêtre « Ajouter à l'agenda » : fichier .ics (Apple, Outlook, Thunderbird, Android…),
   Google Agenda et Outlook.com en un clic. */
export function AddToCalendar({ a, projectName, onClose }: { a: Appointment; projectName?: string; onClose: () => void }) {
  async function downloadIcs() {
    try {
      const res = await fetch(API + '/appointments/' + a.id + '/ics', { headers: { Authorization: 'Bearer ' + getTok() } })
      if (!res.ok) throw new Error(tt('cal.fail'))
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const el = document.createElement('a')
      el.href = url
      el.download = 'rendez-vous.ics'
      document.body.appendChild(el)
      el.click()
      el.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      toast(tt('cal.downloaded'))
      onClose()
    } catch (e: any) { toastErr(e.message) }
  }

  const open = (url: string) => { window.open(url, '_blank', 'noopener'); onClose() }

  return (
    <Modal title={tt('cal.add')} onClose={onClose}>
      <p className="sub" style={{ marginTop: 0 }}>{tt('cal.hint')}</p>
      <div style={{ display: 'grid', gap: 8 }}>
        <button className="btn ghost block" onClick={downloadIcs}>📥 {tt('cal.ics')}</button>
        <button className="btn ghost block" onClick={() => open(googleCalendarUrl(a, projectName))}>{tt('cal.google')}</button>
        <button className="btn ghost block" onClick={() => open(outlookCalendarUrl(a, projectName))}>{tt('cal.outlook')}</button>
      </div>
    </Modal>
  )
}
