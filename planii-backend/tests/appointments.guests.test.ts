import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import * as MailService from '../src/services/mail.service'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

describe('appointments with external guests', () => {
  let ownerId = ''
  let ownerToken = ''
  let outsiderToken = ''
  let projectId = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    ownerId = uid()
    const outsiderId = uid()
    projectId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8)', [
      ownerId, 'Owner', 'owner@planii.app', pass, outsiderId, 'Outsider', 'outsider@planii.app', pass,
    ])
    await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [projectId, 'Projet test', 'solo', ownerId])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4)', [uid(), projectId, ownerId, 'owner'])
    ownerToken = UserView.signToken({ id: ownerId, name: 'Owner', email: 'owner@planii.app', pass_hash: pass } as never)
    outsiderToken = UserView.signToken({ id: outsiderId, name: 'Outsider', email: 'outsider@planii.app', pass_hash: pass } as never)
  })

  afterEach(() => { vi.restoreAllMocks() })

  const body = (extra: object = {}) => ({
    title: 'Point client', description: 'Visio', date: '2026-12-20', timeStart: '09:00', timeEnd: '10:00',
    participantIds: [ownerId], ...extra,
  })

  it('rejects an invalid guest address', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post(`/api/projects/${projectId}/appointments`)
      .set('Authorization', `Bearer ${ownerToken}`).send(body({ guestEmails: ['pas-un-mail'] }))
    expect(r.status).toBe(400)
  })

  it('stores guests (lowercased, deduplicated) and mails them the .ics', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const r = await request(app).post(`/api/projects/${projectId}/appointments`)
      .set('Authorization', `Bearer ${ownerToken}`).send(body({ guestEmails: ['Client@Example.com', 'client@example.com', 'autre@example.com'] }))
    expect(r.status).toBe(200)

    const list = await request(app).get(`/api/projects/${projectId}/appointments`).set('Authorization', `Bearer ${ownerToken}`)
    expect(list.body.appointments[0].guestEmails).toEqual(['autre@example.com', 'client@example.com'])

    await vi.waitFor(() => {
      const calls = sendMail.mock.calls.filter((c) => c[0] === 'client@example.com')
      expect(calls).toHaveLength(1)
      const att = (calls[0][4] as { filename: string; content: string }[])[0]
      expect(att.filename).toMatch(/\.ics$/)
      expect(att.content).toContain('DTSTART:20261220T090000')
    })
  })

  it('accepts a guest-only appointment and mails the cancellation on delete', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const r = await request(app).post(`/api/projects/${projectId}/appointments`)
      .set('Authorization', `Bearer ${ownerToken}`).send(body({ participantIds: [], guestEmails: ['client@example.com'] }))
    expect(r.status).toBe(200)

    const del = await request(app).delete(`/api/appointments/${r.body.appointmentId}`).set('Authorization', `Bearer ${ownerToken}`)
    expect(del.status).toBe(200)
    await vi.waitFor(() => {
      const cancel = sendMail.mock.calls.find((c) => c[0] === 'client@example.com' && String(c[1]).includes('annulé'))
      expect(cancel).toBeTruthy()
      expect((cancel![4] as { content: string }[])[0].content).toContain('METHOD:CANCEL')
    })
  })

  it('serves the .ics to members only, and through a signed link', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const r = await request(app).post(`/api/projects/${projectId}/appointments`)
      .set('Authorization', `Bearer ${ownerToken}`).send(body())
    const id = r.body.appointmentId

    const ok = await request(app).get(`/api/appointments/${id}/ics`).set('Authorization', `Bearer ${ownerToken}`)
    expect(ok.status).toBe(200)
    expect(ok.headers['content-type']).toContain('text/calendar')
    expect(ok.text).toContain('SUMMARY:Point client')

    expect((await request(app).get(`/api/appointments/${id}/ics`).set('Authorization', `Bearer ${outsiderToken}`)).status).toBe(403)
    expect((await request(app).post(`/api/appointments/${id}/ics-link`).set('Authorization', `Bearer ${outsiderToken}`)).status).toBe(403)

    const link = await request(app).post(`/api/appointments/${id}/ics-link`).set('Authorization', `Bearer ${ownerToken}`)
    const token = String(link.body.url).split('/').pop()
    const viaLink = await request(app).get(`/api/appointments/ics/${token}`)
    expect(viaLink.status).toBe(200)
    expect(viaLink.text).toContain('BEGIN:VCALENDAR')
    expect((await request(app).get('/api/appointments/ics/not-a-token')).status).toBe(401)
  })
})
