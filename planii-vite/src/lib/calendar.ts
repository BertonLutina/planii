/** Liens « Ajouter à l'agenda » (Google, Outlook.com). Heures locales, sans fuseau : 14:00 reste 14:00.
 *  Dupliqué dans planii-mobile/src/lib/calendar.ts : garder synchronisé. */

type Slot = { title: string; description?: string | null; date: string; timeStart: string; timeEnd: string }

const compact = (date: string, time: string) => date.replace(/-/g, '') + 'T' + time.replace(':', '') + '00'
const iso = (date: string, time: string) => `${date}T${time}:00`

export function googleCalendarUrl(a: Slot, projectName?: string): string {
  const details = [a.description, projectName ? `Projet : ${projectName}` : ''].filter(Boolean).join('\n')
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: a.title,
    dates: `${compact(a.date, a.timeStart)}/${compact(a.date, a.timeEnd)}`,
    details,
  })
  return 'https://calendar.google.com/calendar/render?' + q.toString()
}

export function outlookCalendarUrl(a: Slot, projectName?: string): string {
  const body = [a.description, projectName ? `Projet : ${projectName}` : ''].filter(Boolean).join('\n')
  const q = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: a.title,
    startdt: iso(a.date, a.timeStart),
    enddt: iso(a.date, a.timeEnd),
    body,
  })
  return 'https://outlook.live.com/calendar/0/deeplink/compose?' + q.toString()
}
