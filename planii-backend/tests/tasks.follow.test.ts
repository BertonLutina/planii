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

/** L'assigneur (créateur) doit être prévenu par e-mail quand le responsable fait avancer la tâche. */
describe('creator follow-up emails', () => {
  let ownerId = '', memberId = '', taskId = '', projectId = ''
  let ownerToken = '', memberToken = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    ownerId = uid(); memberId = uid(); projectId = uid(); taskId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8)', [
      ownerId, 'Owner', 'owner@planii.app', pass, memberId, 'Member', 'member@planii.app', pass,
    ])
    await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [projectId, 'Projet test', 'team', ownerId])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4), ($5,$2,$6,$7)', [
      uid(), projectId, ownerId, 'owner', uid(), memberId, 'member',
    ])
    await q(`INSERT INTO task_statuses (id,project_id,key,label,color,position,fixed) VALUES ($1,$2,'todo','À faire','#9a988f',0,true)`, [uid(), projectId])
    await q(`INSERT INTO task_statuses (id,project_id,key,label,color,position,fixed) VALUES ($1,$2,'in_progress','En cours','#3b82d6',1,true)`, [uid(), projectId])
    await q('INSERT INTO tasks (id,project_id,title,assignee_id,created_by,status_key) VALUES ($1,$2,$3,$4,$5,$6)', [taskId, projectId, 'Ma tâche', memberId, ownerId, 'todo'])
    ownerToken = UserView.signToken({ id: ownerId, name: 'Owner', email: 'owner@planii.app', pass_hash: pass } as never)
    memberToken = UserView.signToken({ id: memberId, name: 'Member', email: 'member@planii.app', pass_hash: pass } as never)
  })

  afterEach(() => { vi.restoreAllMocks() })

  const toOwner = (spy: ReturnType<typeof vi.spyOn>) =>
    spy.mock.calls.filter((c) => c[0] === 'owner@planii.app' && (c[3] as { key?: string } | undefined)?.key === 'tFollow')

  it('mails the creator when the assignee changes the status', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const r = await request(app).patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${memberToken}`).send({ statusKey: 'in_progress' })
    expect(r.status).toBe(200)
    const calls = toOwner(sendMail)
    expect(calls).toHaveLength(1)
    expect((calls[0][2] as { intro: string }).intro).toContain('Member')
    expect((calls[0][2] as { intro: string }).intro).toContain('En cours')
  })

  it('mails the creator when the assignee comments, but not for the creator’s own comment', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    const own = await request(app).post(`/api/tasks/${taskId}/comments`).set('Authorization', `Bearer ${ownerToken}`).send({ body: 'Je commente moi-même' })
    expect(own.status).toBe(200)
    expect(toOwner(sendMail)).toHaveLength(0)

    const r = await request(app).post(`/api/tasks/${taskId}/comments`).set('Authorization', `Bearer ${memberToken}`).send({ body: 'C’est avancé' })
    expect(r.status).toBe(200)
    const calls = toOwner(sendMail)
    expect(calls).toHaveLength(1)
    expect(JSON.stringify(calls[0][2])).toContain('C’est avancé')
  })

  it('does not mail the creator about their own changes, and honours the preference', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sendMail = vi.spyOn(MailService, 'sendMail').mockResolvedValue(undefined)
    await request(app).patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${ownerToken}`).send({ statusKey: 'in_progress' })
    expect(toOwner(sendMail)).toHaveLength(0)
    // Les prefs sont transmises à sendMail, qui applique le refus : la clé et les prefs du créateur voyagent avec l'appel.
    await q(`UPDATE users SET email_notifs='{"tFollow":false}' WHERE id=$1`, [ownerId])
    await request(app).patch(`/api/tasks/${taskId}`).set('Authorization', `Bearer ${memberToken}`).send({ priority: 2 })
    const calls = toOwner(sendMail)
    expect(calls).toHaveLength(1)
    expect((calls[0][3] as { prefs: unknown }).prefs).toEqual({ tFollow: false })
  })
})
