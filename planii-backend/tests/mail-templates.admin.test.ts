import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import { mt } from '../src/lib/mail-i18n'
import { loadMailOverrides } from '../src/services/mail-templates.service'
import * as UserView from '../src/views/User.view'
import * as MailService from '../src/services/mail.service'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

describe('admin mail templates', () => {
  let adminToken = '', userToken = '', adminId = '', nlId = '', ownerId = '', projectId = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    await q('DELETE FROM mail_templates')
    await loadMailOverrides()
    adminId = uid(); nlId = uid(); ownerId = uid(); projectId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8), ($9,$10,$11,$12)', [
      adminId, 'Admin', 'berton.lutina@hotmail.com', pass,
      nlId, 'Jan', 'jan@planii.app', pass,
      ownerId, 'Owner', 'owner@planii.app', pass,
    ])
    await q('UPDATE users SET lang=$1 WHERE id=$2', ['nl', nlId])
    await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [projectId, 'Project X', 'team', ownerId])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4), ($5,$2,$6,$7)', [uid(), projectId, ownerId, 'owner', uid(), nlId, 'member'])
    await q(`INSERT INTO task_statuses (id,project_id,key,label,color,position,fixed) VALUES ($1,$2,'todo','À faire','#9a988f',0,true)`, [uid(), projectId])
    adminToken = UserView.signToken({ id: adminId, name: 'Admin', email: 'berton.lutina@hotmail.com', pass_hash: pass } as never)
    userToken = UserView.signToken({ id: ownerId, name: 'Owner', email: 'owner@planii.app', pass_hash: pass } as never)
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    if (dbAvailable) { await q('DELETE FROM mail_templates'); await loadMailOverrides() }
  })

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` })

  it('is reserved to the super admin', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    expect((await request(app).get('/api/admin/mail-templates').set(auth(userToken))).status).toBe(403)
    expect((await request(app).get('/api/admin/mail-templates')).status).toBe(401)
  })

  it('lists every template with the 9 languages, defaults and variables', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).get('/api/admin/mail-templates').set(auth(adminToken))
    expect(r.status).toBe(200)
    expect(r.body.langs).toHaveLength(9)
    const assign = r.body.templates.find((t: { id: string }) => t.id === 'tAssign')
    const subject = assign.items.find((i: { key: string }) => i.key === 'tAssign.s')
    expect(subject.vars).toEqual(['title'])
    expect(subject.values.nl).toEqual({ default: 'Taak toegewezen: {title}', custom: null })
  })

  it('saves a custom text for ONE language only, and resets it', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const put = await request(app).put('/api/admin/mail-templates/nl/tAssign.s').set(auth(adminToken)).send({ text: 'Nieuwe taak voor jou: {title}' })
    expect(put.status).toBe(200)
    expect(mt('nl', 'tAssign.s', { title: 'X' })).toBe('Nieuwe taak voor jou: X')
    expect(mt('en', 'tAssign.s', { title: 'X' })).toBe('Task assigned: X')
    expect(mt('fr', 'tAssign.s', { title: 'X' })).toBe('Tâche attribuée : X')
    const del = await request(app).delete('/api/admin/mail-templates/nl/tAssign.s').set(auth(adminToken))
    expect(del.status).toBe(200)
    expect(mt('nl', 'tAssign.s', { title: 'X' })).toBe('Taak toegewezen: X')
  })

  it('rejects unknown variables, line breaks, unknown keys and languages', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const put = (lang: string, key: string, text: string) => request(app).put(`/api/admin/mail-templates/${lang}/${key}`).set(auth(adminToken)).send({ text })
    expect((await put('nl', 'tAssign.s', 'Hallo {password}')).status).toBe(400)
    expect((await put('nl', 'tAssign.s', 'Regel 1\nBcc: evil@example.com')).status).toBe(400)
    expect((await put('nl', 'tAssign.s', '   ')).status).toBe(400)
    expect((await put('nl', 'nope.s', 'x')).status).toBe(404)
    expect((await put('zz', 'tAssign.s', 'x')).status).toBe(400)
  })

  it('drops the override when the text is saved back to the default', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    await request(app).put('/api/admin/mail-templates/en/tAssign.s').set(auth(adminToken)).send({ text: 'Custom: {title}' })
    await request(app).put('/api/admin/mail-templates/en/tAssign.s').set(auth(adminToken)).send({ text: 'Task assigned: {title}' })
    const r = await request(app).get('/api/admin/mail-templates').set(auth(adminToken))
    const item = r.body.templates.find((t: { id: string }) => t.id === 'tAssign').items.find((i: { key: string }) => i.key === 'tAssign.s')
    expect(item.values.en.custom).toBeNull()
  })

  it('renders a preview in the chosen language, including an unsaved draft', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post('/api/admin/mail-templates/tAssign/preview').set(auth(adminToken)).send({ lang: 'nl', texts: { 'tAssign.s': 'Concept: {title}' } })
    expect(r.status).toBe(200)
    expect(r.body.subject).toBe('Concept: Website redesign')
    expect(r.body.html).toContain('<html lang="nl">')
    expect(r.body.html).toContain('Je ontvangt deze e-mail')
    expect(mt('nl', 'tAssign.s', { title: 'X' })).toBe('Taak toegewezen: X') // le brouillon n'est pas enregistré
  })

  it('sends a task-assignment mail in the language of the recipient, with their custom text', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    await request(app).put('/api/admin/mail-templates/nl/tAssign.i').set(auth(adminToken)).send({ text: '{actor} heeft “{title}” voor je klaargezet in “{project}”.' })
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const r = await request(app).post(`/api/projects/${projectId}/tasks`).set(auth(userToken)).send({ title: 'Contract', assigneeId: nlId })
    expect(r.status).toBeLessThan(300)
    await new Promise((res) => setTimeout(res, 150))
    const call = sendMail.mock.calls.find((c) => c[0] === 'jan@planii.app')
    expect(call).toBeTruthy()
    expect(call![1]).toBe('Taak toegewezen: Contract')
    const opts = call![2] as { intro: string; lang: string; ctaText: string }
    expect(opts.intro).toBe('Owner heeft “Contract” voor je klaargezet in “Project X”.')
    expect(opts.lang).toBe('nl')
    expect(opts.ctaText).toBe('Planii openen')
  })

  it('refuses the test e-mail when the mail server is not configured', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post('/api/admin/mail-templates/tAssign/test').set(auth(adminToken)).send({ lang: 'nl' })
    expect(r.status).toBe(503)
  })
})
