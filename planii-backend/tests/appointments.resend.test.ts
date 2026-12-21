import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q, one } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import * as MailService from '../src/services/mail.service'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

/** Renvoyer l'e-mail d'un rendez-vous (avec le .ics) à tout le monde ou à une seule personne. */
describe('resend appointment email', () => {
  let projectId = '', apptId = '', ownerId = '', aId = '', bId = ''
  let ownerToken = '', aToken = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    ownerId = uid(); aId = uid(); bId = uid(); projectId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash,lang) VALUES ($1,$2,$3,$4,$13),($5,$6,$7,$8,$14),($9,$10,$11,$12,$13)', [
      ownerId, 'Owner', 'owner@planii.app', pass, aId, 'Jan', 'jan@planii.app', pass, bId, 'Marie', 'marie@planii.app', pass, 'fr', 'nl',
    ])
    await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [projectId, 'Projet', 'group', ownerId])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4),($5,$2,$6,$7),($8,$2,$9,$7)', [uid(), projectId, ownerId, 'owner', uid(), aId, 'member', uid(), bId])
    ownerToken = UserView.signToken({ id: ownerId, name: 'Owner', email: 'owner@planii.app', pass_hash: pass } as never)
    aToken = UserView.signToken({ id: aId, name: 'Jan', email: 'jan@planii.app', pass_hash: pass } as never)
    vi.spyOn(MailService, 'sendMail').mockResolvedValue('sent')
    const r = await request(app).post(`/api/projects/${projectId}/appointments`).set('Authorization', `Bearer ${ownerToken}`).send({
      title: 'Point client', date: '2026-12-20', timeStart: '09:00', timeEnd: '10:00', participantIds: [aId, bId], guestEmails: ['client@example.com'],
    })
    apptId = r.body.appointmentId
    await vi.waitFor(() => expect((MailService.sendMail as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3))
    ;(MailService.sendMail as unknown as ReturnType<typeof vi.fn>).mockClear()
  })

  afterEach(() => { vi.restoreAllMocks() })

  const resend = (token: string, body: object = {}) =>
    request(app).post(`/api/appointments/${apptId}/resend`).set('Authorization', `Bearer ${token}`).send(body)
  const calls = () => (MailService.sendMail as unknown as ReturnType<typeof vi.fn>).mock.calls

  it('resends to one member only, in their language, with the .ics, without a new in-app notification', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const before = await one<{ c: number }>('SELECT count(*)::int AS c FROM notifications WHERE user_id=$1', [aId])
    const r = await resend(ownerToken, { userIds: [aId] })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ sent: 1, skipped: 0, failed: 0, cooldown: 0 })
    expect(calls()).toHaveLength(1)
    expect(calls()[0][0]).toBe('jan@planii.app')
    expect(calls()[0][1]).toBe('Afspraak: Point client')
    expect((calls()[0][4] as { filename: string }[])[0].filename).toMatch(/\.ics$/)
    const after = await one<{ c: number }>('SELECT count(*)::int AS c FROM notifications WHERE user_id=$1', [aId])
    expect(after!.c).toBe(before!.c)
  })

  it('resends to a single external guest, or to everyone', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    expect((await resend(ownerToken, { emails: ['client@example.com'] })).body.sent).toBe(1)
    expect(calls().map((c) => c[0])).toEqual(['client@example.com'])
    calls().length = 0
    const all = await resend(ownerToken)
    expect(all.body.sent).toBe(2) // Jan et Marie ; le client vient d'être relancé (anti-doublon)
    expect(all.body.cooldown).toBe(1)
    expect(calls().map((c) => c[0]).sort()).toEqual(['jan@planii.app', 'marie@planii.app'])
  })

  it('does not send the same person twice within a minute', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    await resend(ownerToken, { userIds: [aId] })
    calls().length = 0
    const again = await resend(ownerToken, { userIds: [aId] })
    expect(again.body).toMatchObject({ sent: 0, cooldown: 1 })
    expect(calls()).toHaveLength(0)
  })

  it('refuses unknown recipients, non-organisers and reports a mail server that is off', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    expect((await resend(ownerToken, { emails: ['inconnu@example.com'] })).status).toBe(400)
    expect((await resend(ownerToken, { userIds: [uid()] })).status).toBe(400)
    expect((await resend(aToken, { userIds: [aId] })).status).toBe(403)
    ;(MailService.sendMail as unknown as ReturnType<typeof vi.fn>).mockResolvedValue('off')
    expect((await resend(ownerToken, { userIds: [bId] })).status).toBe(503)
  })

  it('reports members who turned this email off as skipped', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    ;(MailService.sendMail as unknown as ReturnType<typeof vi.fn>).mockResolvedValue('skipped')
    const r = await resend(ownerToken, { userIds: [bId] })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ sent: 0, skipped: 1 })
  })
})
