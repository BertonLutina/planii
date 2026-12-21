import { q, one, many } from '../db/pool'
import { uid } from '../lib/utils'
import { fail } from '../core/http-error'
import { env } from '../config/env'
import * as ProjectModel from '../models/Project.model'
import * as UserModel from '../models/User.model'
import { mt, mlang } from '../lib/mail-i18n'
import { EMAIL_RE } from '../lib/email'
import jwt from 'jsonwebtoken'
import { sendMail, type SendResult } from './mail.service'
import { buildIcs, icsFilename } from '../lib/ics'
import { logActivity, notify, bump } from './notification.service'

type AppointmentBody = {
  title?: string
  description?: string
  date?: string
  timeStart?: string
  timeEnd?: string
  participantIds?: string[]
  guestEmails?: string[]
}

function cleanTime(v: unknown) {
  const s = String(v || '').trim()
  return /^\d{2}:\d{2}$/.test(s) ? s : ''
}


/** Adresses valides, en minuscules, sans doublon. Une adresse invalide refuse la requête. */
function cleanEmails(v: unknown): string[] {
  const out = new Set<string>()
  for (const raw of Array.isArray(v) ? v : []) {
    const e = String(raw || '').trim().toLowerCase()
    if (!e) continue
    if (e.length > 254 || !EMAIL_RE.test(e)) fail(400, `Adresse e-mail invalide : ${e}`)
    out.add(e)
  }
  if (out.size > 50) fail(400, 'Maximum 50 invités extérieurs')
  return [...out]
}

async function loadGuests(appointmentId: string) {
  return (await many<{ email: string }>('SELECT email FROM appointment_guests WHERE appointment_id=$1 ORDER BY email', [appointmentId])).map((g) => g.email)
}

async function saveGuests(appointmentId: string, emails: string[]) {
  await q('DELETE FROM appointment_guests WHERE appointment_id=$1', [appointmentId])
  for (const email of emails) await q('INSERT INTO appointment_guests (appointment_id, email) VALUES ($1,$2)', [appointmentId, email])
}

function cleanDate(v: unknown) {
  const s = String(v || '').trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''
}

const MAIL_LOCALES: Record<string, string> = { fr: 'fr-FR', en: 'en-GB', nl: 'nl-NL', es: 'es-ES', pt: 'pt-PT', it: 'it-IT', el: 'el-GR', ru: 'ru-RU', sw: 'sw-KE' }

/** Date et créneau ; `lang` = langue du destinataire (français par défaut pour les notifications dans l'appli). */
function formatSlot(date: string, start: string, end: string, lang: string | null | undefined = 'fr') {
  const d = new Date(date + 'T12:00:00')
  const label = Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString(MAIL_LOCALES[mlang(lang)], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${label} · ${start} – ${end}`
}

function assertProjectOpen(p: Awaited<ReturnType<typeof ProjectModel.findById>>) {
  if (ProjectModel.isClosed(p)) fail(423, 'Projet clôturé : seule la réouverture ou la suppression est autorisée')
}

async function assertMember(projectId: string, userId: string) {
  const m = await ProjectModel.findMembership(projectId, userId)
  if (!m) fail(403, 'Non membre')
  return m
}

async function loadParticipants(appointmentId: string) {
  return many<{ id: string; name: string; email: string; lang?: string | null; email_notifs?: unknown }>(
    `SELECT u.id, u.name, u.email, u.lang, u.email_notifs FROM appointment_participants ap
     JOIN users u ON u.id = ap.user_id WHERE ap.appointment_id = $1 ORDER BY u.name`,
    [appointmentId],
  )
}

async function sendAppointmentMails({
  project,
  actor,
  appointment,
  participants,
  guests = [],
  kind,
  only,
}: {
  project: { id: string; name: string }
  actor: { id: string; name: string; lang?: string | null }
  guests?: string[]
  appointment: { id: string; title: string; description?: string | null; date: string; timeStart: string; timeEnd: string }
  participants: { id: string; name: string; email: string; lang?: string | null; email_notifs?: unknown }[]
  kind: 'created' | 'updated' | 'cancelled'
  /** Renvoi : seulement ces personnes (ids de membres / adresses d'invités), sans nouvelle notification dans l'appli. */
  only?: { userIds: Set<string>; emails: Set<string> }
}): Promise<MailOutcome[]> {
  const outcomes: MailOutcome[] = []
  const slot = formatSlot(appointment.date, appointment.timeStart, appointment.timeEnd)
  const subject = kind === 'created'
    ? `Rendez-vous : ${appointment.title}`
    : kind === 'cancelled' ? `Rendez-vous annulé : ${appointment.title}` : `Rendez-vous modifié : ${appointment.title}`
  const key = kind === 'created' ? 'apptNew' : 'apptUpd'
  const mkey = kind === 'cancelled' ? 'apptDel' : key
  const rowsFor = (l?: string | null): ([string, string] | null)[] => [
    [mt(l, 'r.project'), project.name],
    [mt(l, 'r.title'), appointment.title],
    [mt(l, 'r.slot'), formatSlot(appointment.date, appointment.timeStart, appointment.timeEnd, l)],
    appointment.description ? [mt(l, 'r.desc'), appointment.description] : null,
    [mt(l, 'r.organizer'), actor.name],
  ]
  const ics = buildIcs({ ...appointment, projectName: project.name, organizer: actor.name, url: env.webUrl, sequence: kind === 'created' && !only ? 0 : Math.floor(Date.now() / 1000) }, { method: kind === 'cancelled' ? 'CANCEL' : 'PUBLISH' })
  const attachments = [{ filename: icsFilename(appointment.title), content: ics, contentType: `text/calendar; charset=utf-8; method=${kind === 'cancelled' ? 'CANCEL' : 'PUBLISH'}` }]
  for (const p of participants) {
    if (!p.email) continue
    if (only && !only.userIds.has(p.id)) continue
    const status = await sendMail(p.email, mt(p.lang, mkey + '.s', { title: appointment.title }), {
      intro: mt(p.lang, mkey + '.i', { actor: actor.name, project: project.name }),
      rows: rowsFor(p.lang),
      lang: p.lang, ctaText: mt(p.lang, 'cta'),
      ctaUrl: env.webUrl,
    }, { key, userId: p.id, prefs: p.email_notifs }, attachments)
    outcomes.push({ type: 'user', id: p.id, name: p.name, email: p.email, status: status ?? 'sent' })
    if (!only && p.id !== actor.id && kind !== 'cancelled') {
      await notify(
        p.id,
        kind === 'created' ? 'appointment_created' : 'appointment_updated',
        subject,
        `Projet « ${project.name} » · ${slot}`,
        { actorId: actor.id, projectId: project.id, target: project.name },
      )
    }
  }
  const known = new Set(participants.map((p) => (p.email || '').toLowerCase()))
  for (const email of guests) {
    if (known.has(email)) continue
    if (only && !only.emails.has(email)) continue
    const status = await sendMail(email, mt(actor.lang, mkey + '.s', { title: appointment.title }), {
      intro: mt(actor.lang, mkey + '.i', { actor: actor.name, project: project.name }),
      rows: rowsFor(actor.lang),
      lang: actor.lang, ctaText: mt(actor.lang, 'cta'),
      ctaUrl: env.webUrl,
    }, undefined, attachments)
    outcomes.push({ type: 'guest', email, status: status ?? 'sent' })
  }
  return outcomes
}

export type MailOutcome = { type: 'user' | 'guest'; id?: string; name?: string; email: string; status: SendResult | 'cooldown' }

/** Anti-doublon : une même personne ne reçoit pas deux renvois d'un même rendez-vous en moins d'une minute. */
const RESEND_COOLDOWN_MS = 60_000
const lastResend = new Map<string, number>()

/** Renvoie l'e-mail (avec le fichier .ics) d'un rendez-vous : à tous, ou seulement à certains membres / invités.
 *  Réservé au créateur et aux responsables du projet ; n'écrit jamais à une adresse qui n'est pas déjà dans le rendez-vous. */
export async function resendAppointmentMail(appointmentId: string, userId: string, body: { userIds?: unknown; emails?: unknown }) {
  const row = await one('SELECT * FROM appointments WHERE id=$1', [appointmentId])
  if (!row) fail(404, 'Rendez-vous introuvable')
  const p = await ProjectModel.findById(row.project_id)
  if (!p) fail(404, 'Projet introuvable')
  const m = await assertMember(p.id, userId)
  assertProjectOpen(p)
  if (!(row.created_by === userId || ProjectModel.canManageRole(m.role))) fail(403, 'Seul le créateur ou un responsable peut renvoyer ce rendez-vous')

  const participants = await loadParticipants(appointmentId)
  const guests = await loadGuests(appointmentId)
  const wantIds = Array.isArray(body.userIds) ? body.userIds.map(String) : []
  const wantEmails = Array.isArray(body.emails) ? body.emails.map((e) => String(e).trim().toLowerCase()) : []
  const everyone = !wantIds.length && !wantEmails.length
  if (wantIds.some((id) => !participants.some((x) => x.id === id)) || wantEmails.some((e) => !guests.includes(e))) {
    fail(400, 'Destinataire inconnu pour ce rendez-vous')
  }
  const only = everyone ? undefined : { userIds: new Set(wantIds), emails: new Set(wantEmails) }

  const now = Date.now()
  const blocked = (key: string) => (lastResend.get(appointmentId + '|' + key) ?? 0) > now - RESEND_COOLDOWN_MS
  const targetIds = new Set(participants.filter((x) => (only ? only.userIds.has(x.id) : true) && !blocked(x.id)).map((x) => x.id))
  const targetEmails = new Set(guests.filter((e) => (only ? only.emails.has(e) : true) && !blocked(e)))
  const cooling: MailOutcome[] = [
    ...participants.filter((x) => (only ? only.userIds.has(x.id) : true) && blocked(x.id)).map((x) => ({ type: 'user' as const, id: x.id, name: x.name, email: x.email, status: 'cooldown' as const })),
    ...guests.filter((e) => (only ? only.emails.has(e) : true) && blocked(e)).map((e) => ({ type: 'guest' as const, email: e, status: 'cooldown' as const })),
  ]

  const actor = await UserModel.findById(userId)
  const done = await sendAppointmentMails({
    project: { id: p.id, name: p.name },
    actor: { id: userId, name: actor?.name || '', lang: actor?.lang },
    appointment: { id: appointmentId, title: String(row.title), description: row.description as string | null, date: String(row.appointment_date), timeStart: String(row.time_start), timeEnd: String(row.time_end) },
    participants,
    guests,
    kind: 'created',
    only: { userIds: targetIds, emails: targetEmails },
  })
  for (const o of done) if (o.status === 'sent') lastResend.set(appointmentId + '|' + (o.id || o.email), now)
  const results = [...done, ...cooling]
  if (results.length && results.every((r) => r.status === 'off')) fail(503, 'L’envoi d’e-mails n’est pas configuré sur ce serveur.')
  const count = (s: MailOutcome['status']) => results.filter((r) => r.status === s).length
  return { sent: count('sent'), skipped: count('skipped'), failed: count('failed'), cooldown: count('cooldown'), results }
}

function appointmentView(row: Record<string, unknown>, participants: { id: string; name: string }[], guestEmails: string[] = []) {
  return {
    id: row.id,
    title: row.title,
    description: row.description || null,
    date: row.appointment_date,
    timeStart: row.time_start,
    timeEnd: row.time_end,
    createdBy: row.created_by,
    at: row.created_at,
    participants,
    guestEmails,
  }
}

export async function listAppointments(projectId: string, userId: string) {
  await assertMember(projectId, userId)
  const rows = await many(
    'SELECT * FROM appointments WHERE project_id=$1 ORDER BY appointment_date ASC, time_start ASC',
    [projectId],
  )
  const items = []
  for (const row of rows) {
    const participants = await loadParticipants(String(row.id))
    items.push(appointmentView(row, participants.map((p) => ({ id: p.id, name: p.name })), await loadGuests(String(row.id))))
  }
  return items
}

export async function createAppointment(projectId: string, userId: string, body: AppointmentBody) {
  const p = await ProjectModel.findById(projectId)
  if (!p) fail(404, 'Projet introuvable')
  await assertMember(p.id, userId)
  assertProjectOpen(p)

  const title = (body.title || '').trim()
  const description = (body.description || '').trim() || null
  const date = cleanDate(body.date)
  const timeStart = cleanTime(body.timeStart)
  const timeEnd = cleanTime(body.timeEnd)
  const participantIds = [...new Set((body.participantIds || []).map(String).filter(Boolean))]
  const guests = cleanEmails(body.guestEmails)

  if (!title) fail(400, 'Intitulé requis')
  if (!date) fail(400, 'Date invalide')
  if (!timeStart || !timeEnd) fail(400, 'Créneau horaire invalide')
  if (timeStart >= timeEnd) fail(400, 'L’heure de fin doit être après l’heure de début')
  if (!participantIds.length && !guests.length) fail(400, 'Sélectionnez au moins un participant')

  const memberIds = new Set(
    (await many<{ user_id: string }>('SELECT user_id FROM memberships WHERE project_id=$1', [p.id]))
      .map((m) => m.user_id),
  )
  for (const pid of participantIds) {
    if (!memberIds.has(pid)) fail(400, 'Participant invalide')
  }

  const appointmentId = uid()
  await q(
    `INSERT INTO appointments (id, project_id, title, description, appointment_date, time_start, time_end, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [appointmentId, p.id, title, description, date, timeStart, timeEnd, userId],
  )
  for (const pid of participantIds) {
    await q('INSERT INTO appointment_participants (appointment_id, user_id) VALUES ($1,$2)', [appointmentId, pid])
  }
  await saveGuests(appointmentId, guests)

  const actor = await UserModel.findById(userId)
  const participants = await loadParticipants(appointmentId)
  const slot = formatSlot(date, timeStart, timeEnd)
  await logActivity(p.id, userId, 'appointment_created', `a planifié un rendez-vous : « ${title} » (${slot})`)
  bump(p.id)

  if (actor) {
    sendAppointmentMails({
      project: p,
      actor,
      appointment: { id: appointmentId, title, description, date, timeStart, timeEnd },
      participants,
      guests,
      kind: 'created',
    }).catch(() => {})
  }

  return appointmentId
}

export async function updateAppointment(appointmentId: string, userId: string, body: AppointmentBody) {
  const row = await one('SELECT * FROM appointments WHERE id=$1', [appointmentId])
  if (!row) fail(404, 'Rendez-vous introuvable')

  const p = await ProjectModel.findById(row.project_id)
  if (!p) fail(404, 'Projet introuvable')
  const m = await assertMember(p.id, userId)
  assertProjectOpen(p)

  const canEdit = row.created_by === userId || ProjectModel.canManageRole(m.role)
  if (!canEdit) fail(403, 'Seul le créateur ou un responsable peut modifier ce rendez-vous')

  const title = (body.title || '').trim()
  const description = (body.description || '').trim() || null
  const date = cleanDate(body.date)
  const timeStart = cleanTime(body.timeStart)
  const timeEnd = cleanTime(body.timeEnd)
  const participantIds = [...new Set((body.participantIds || []).map(String).filter(Boolean))]
  const guests = cleanEmails(body.guestEmails)

  if (!title) fail(400, 'Intitulé requis')
  if (!date) fail(400, 'Date invalide')
  if (!timeStart || !timeEnd) fail(400, 'Créneau horaire invalide')
  if (timeStart >= timeEnd) fail(400, 'L’heure de fin doit être après l’heure de début')
  if (!participantIds.length && !guests.length) fail(400, 'Sélectionnez au moins un participant')

  const memberIds = new Set(
    (await many<{ user_id: string }>('SELECT user_id FROM memberships WHERE project_id=$1', [p.id]))
      .map((x) => x.user_id),
  )
  for (const pid of participantIds) {
    if (!memberIds.has(pid)) fail(400, 'Participant invalide')
  }

  await q(
    `UPDATE appointments SET title=$1, description=$2, appointment_date=$3, time_start=$4, time_end=$5
     WHERE id=$6`,
    [title, description, date, timeStart, timeEnd, appointmentId],
  )
  await q('DELETE FROM appointment_participants WHERE appointment_id=$1', [appointmentId])
  for (const pid of participantIds) {
    await q('INSERT INTO appointment_participants (appointment_id, user_id) VALUES ($1,$2)', [appointmentId, pid])
  }
  await saveGuests(appointmentId, guests)

  const actor = await UserModel.findById(userId)
  const participants = await loadParticipants(appointmentId)
  const slot = formatSlot(date, timeStart, timeEnd)
  await logActivity(p.id, userId, 'appointment_updated', `a modifié le rendez-vous : « ${title} » (${slot})`)
  bump(p.id)

  if (actor) {
    sendAppointmentMails({
      project: p,
      actor,
      appointment: { id: appointmentId, title, description, date, timeStart, timeEnd },
      participants,
      guests,
      kind: 'updated',
    }).catch(() => {})
  }
}

export async function deleteAppointment(appointmentId: string, userId: string) {
  const row = await one('SELECT * FROM appointments WHERE id=$1', [appointmentId])
  if (!row) fail(404, 'Rendez-vous introuvable')

  const p = await ProjectModel.findById(row.project_id)
  if (!p) fail(404, 'Projet introuvable')
  const m = await assertMember(p.id, userId)
  assertProjectOpen(p)

  const canDelete = row.created_by === userId || ProjectModel.canManageRole(m.role)
  if (!canDelete) fail(403, 'Seul le créateur ou un responsable peut supprimer ce rendez-vous')

  const participants = await loadParticipants(appointmentId)
  const guests = await loadGuests(appointmentId)
  const actor = await UserModel.findById(userId)
  await q('DELETE FROM appointments WHERE id=$1', [appointmentId])
  await logActivity(p.id, userId, 'appointment_deleted', `a supprimé le rendez-vous : « ${row.title} »`)
  bump(p.id)

  if (actor) {
    sendAppointmentMails({
      project: p,
      actor,
      appointment: {
        id: appointmentId,
        title: String(row.title),
        description: row.description as string | null,
        date: String(row.appointment_date).slice(0, 10),
        timeStart: String(row.time_start).slice(0, 5),
        timeEnd: String(row.time_end).slice(0, 5),
      },
      participants,
      guests,
      kind: 'cancelled',
    }).catch(() => {})
  }
}

export async function appointmentsForProject(projectId: string) {
  const rows = await many(
    'SELECT * FROM appointments WHERE project_id=$1 ORDER BY appointment_date ASC, time_start ASC',
    [projectId],
  )
  const items = []
  for (const row of rows) {
    const participants = await many<{ id: string; name: string }>(
      `SELECT u.id, u.name FROM appointment_participants ap
       JOIN users u ON u.id = ap.user_id WHERE ap.appointment_id = $1 ORDER BY u.name`,
      [row.id],
    )
    items.push(appointmentView(row, participants, await loadGuests(String(row.id))))
  }
  return items
}

/** Rendez-vous des projets dont je suis membre, sur une période (YYYY-MM-DD), optionnellement pour un seul projet. */
export async function listMyAppointments(userId: string, from: string, to: string, projectId?: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) fail(400, 'from et to requis (YYYY-MM-DD)')
  if (from > to) fail(400, 'from doit être antérieur à to')
  const vals: unknown[] = [userId, from, to]
  let extra = ''
  if (projectId) { vals.push(projectId); extra = `AND a.project_id=$${vals.length}` }
  const rows = await many(
    `SELECT a.*, p.name AS project_name FROM appointments a
      JOIN projects p ON p.id=a.project_id
      JOIN memberships m ON m.project_id=p.id AND m.user_id=$1
      WHERE a.appointment_date >= $2 AND a.appointment_date <= $3 ${extra}
      ORDER BY a.appointment_date ASC, a.time_start ASC LIMIT 200`, vals)
  const items = []
  for (const row of rows) {
    const participants = await loadParticipants(String(row.id))
    items.push({ ...appointmentView(row, participants.map((x) => ({ id: x.id, name: x.name })), await loadGuests(String(row.id))), projectId: row.project_id, projectName: row.project_name })
  }
  return items
}

async function buildIcsFor(appointmentId: string) {
  const row = await one('SELECT * FROM appointments WHERE id=$1', [appointmentId])
  if (!row) fail(404, 'Rendez-vous introuvable')
  const p = await ProjectModel.findById(row.project_id)
  const creator = row.created_by ? await UserModel.findById(row.created_by) : null
  const ics = buildIcs({
    id: String(row.id),
    title: String(row.title),
    description: row.description as string | null,
    date: String(row.appointment_date).slice(0, 10),
    timeStart: String(row.time_start).slice(0, 5),
    timeEnd: String(row.time_end).slice(0, 5),
    projectName: p?.name,
    organizer: creator?.name,
    url: env.webUrl,
    sequence: Math.floor(Date.now() / 1000),
  })
  return { filename: icsFilename(String(row.title)), ics, projectId: String(row.project_id) }
}

/** Fichier .ics d'un rendez-vous, pour un membre du projet. */
export async function getAppointmentIcs(appointmentId: string, userId: string) {
  const res = await buildIcsFor(appointmentId)
  await assertMember(res.projectId, userId)
  return res
}

/** Lien signé (10 min) pour ouvrir le .ics sans en-tête d'auth — utile sur mobile (Linking). */
export async function createIcsLink(appointmentId: string, userId: string) {
  const row = await one('SELECT project_id FROM appointments WHERE id=$1', [appointmentId])
  if (!row) fail(404, 'Rendez-vous introuvable')
  await assertMember(String(row.project_id), userId)
  const token = jwt.sign({ aid: appointmentId, k: 'ics' }, env.JWT_SECRET!, { expiresIn: '10m' })
  return `${env.apiUrl}/api/appointments/ics/${token}`
}

export async function getIcsByToken(token: string) {
  let payload: { aid?: string; k?: string }
  try {
    payload = jwt.verify(token, env.JWT_SECRET!) as { aid?: string; k?: string }
  } catch {
    fail(401, 'Lien expiré')
  }
  if (payload!.k !== 'ics' || !payload!.aid) fail(401, 'Lien invalide')
  return buildIcsFor(payload!.aid!)
}
