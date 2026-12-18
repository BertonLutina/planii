/** Génération iCalendar (RFC 5545) pour un rendez-vous Planii.
 *  Heures « flottantes » (sans fuseau) : 14:00 reste 14:00 dans l'agenda de chacun,
 *  ce qui correspond à la façon dont Planii stocke les créneaux. */

export type IcsAppointment = {
  id: string
  title: string
  description?: string | null
  date: string // YYYY-MM-DD
  timeStart: string // HH:MM
  timeEnd: string // HH:MM
  projectName?: string
  organizer?: string
  url?: string
  /** Incrémenté à chaque modification pour que l'agenda remplace l'événement. */
  sequence?: number
}

const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Pliage des lignes à 75 octets max (RFC 5545 §3.1). */
function fold(line: string): string {
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const b = Buffer.byteLength(ch)
    if (bytes + b > 74) {
      out.push(cur)
      cur = ' '
      bytes = 1
    }
    cur += ch
    bytes += b
  }
  out.push(cur)
  return out.join('\r\n')
}

const local = (date: string, time: string) => date.replace(/-/g, '') + 'T' + time.replace(':', '') + '00'
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

export function buildIcs(a: IcsAppointment, opts: { method?: 'PUBLISH' | 'REQUEST' | 'CANCEL' } = {}): string {
  const desc = [a.description, a.projectName ? `Projet : ${a.projectName}` : '', a.organizer ? `Organisateur : ${a.organizer}` : '']
    .filter(Boolean)
    .join('\n')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Planii//Rendez-vous//FR',
    'CALSCALE:GREGORIAN',
    `METHOD:${opts.method || 'PUBLISH'}`,
    'BEGIN:VEVENT',
    `UID:${a.id}@planii.app`,
    `DTSTAMP:${stamp(new Date())}`,
    `SEQUENCE:${a.sequence ?? 0}`,
    `DTSTART:${local(a.date, a.timeStart)}`,
    `DTEND:${local(a.date, a.timeEnd)}`,
    ...(opts.method === 'CANCEL' ? ['STATUS:CANCELLED'] : []),
    `SUMMARY:${esc(a.title)}`,
    ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []),
    ...(a.url ? [`URL:${a.url}`] : []),
    ...(opts.method === 'CANCEL' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(a.title)}`, 'TRIGGER:-PT15M', 'END:VALARM']),
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function icsFilename(title: string): string {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)
  return (base || 'rendez-vous') + '.ics'
}
