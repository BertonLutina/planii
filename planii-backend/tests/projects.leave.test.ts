import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q, one } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

describe('quitter un projet', () => {
  let ownerToken = ''
  let memberToken = ''
  let strangerToken = ''
  let ownerId = ''
  let memberId = ''
  let projectId = ''
  let taskId = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    ownerId = uid(); memberId = uid(); projectId = uid(); taskId = uid()
    const strangerId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8), ($9,$10,$11,$12)', [
      ownerId, 'Owner', 'owner@planii.app', pass,
      memberId, 'Member', 'member@planii.app', pass,
      strangerId, 'Stranger', 'stranger@planii.app', pass,
    ])
    await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [projectId, 'Projet test', 'solo', ownerId])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4), ($5,$2,$6,$7)', [
      uid(), projectId, ownerId, 'owner', uid(), memberId, 'client',
    ])
    await q(`INSERT INTO tasks (id,project_id,title,assignee_id,created_by,status_key) VALUES ($1,$2,$3,$4,$5,'todo')`, [
      taskId, projectId, 'Ma tâche', memberId, ownerId,
    ])
    const sign = (id: string, name: string, email: string) => UserView.signToken({ id, name, email, pass_hash: pass } as never)
    ownerToken = sign(ownerId, 'Owner', 'owner@planii.app')
    memberToken = sign(memberId, 'Member', 'member@planii.app')
    strangerToken = sign(strangerId, 'Stranger', 'stranger@planii.app')
  })

  it('un membre quitte : plus de membership, ses tâches redeviennent à prendre', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post(`/api/projects/${projectId}/leave`).set('Authorization', `Bearer ${memberToken}`)
    expect(r.status).toBe(200)
    expect(await one('SELECT 1 FROM memberships WHERE project_id=$1 AND user_id=$2', [projectId, memberId])).toBeFalsy()
    const t = await one<{ assignee_id: string | null }>('SELECT assignee_id FROM tasks WHERE id=$1', [taskId])
    expect(t?.assignee_id).toBeNull()
    const n = await one('SELECT 1 FROM notifications WHERE user_id=$1 AND type=$2', [ownerId, 'member_left'])
    expect(n).toBeTruthy()
  })

  it('le propriétaire ne peut pas quitter', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post(`/api/projects/${projectId}/leave`).set('Authorization', `Bearer ${ownerToken}`)
    expect(r.status).toBe(403)
  })

  it('un non-membre ne peut pas quitter', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).post(`/api/projects/${projectId}/leave`).set('Authorization', `Bearer ${strangerToken}`)
    expect(r.status).toBe(403)
  })
})
