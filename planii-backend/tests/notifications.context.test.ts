import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

describe('notifications : contexte', () => {
  let ownerToken = ''
  let memberToken = ''
  let projectId = ''
  let taskId = ''

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    const ownerId = uid(), memberId = uid()
    projectId = uid(); taskId = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4), ($5,$6,$7,$8)', [
      ownerId, 'Owner', 'owner@planii.app', pass, memberId, 'Member', 'member@planii.app', pass,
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
  })

  const list = async () => (await request(app).get('/api/notifications').set('Authorization', `Bearer ${memberToken}`)).body.notifications

  it('un commentaire porte son auteur, la tâche et son texte, puis se ferme quand on quitte le projet', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const c = await request(app).post(`/api/tasks/${taskId}/comments`).set('Authorization', `Bearer ${ownerToken}`).send({ body: 'Bravo' })
    expect(c.status).toBeLessThan(300)
    const [n] = await list()
    expect(n).toMatchObject({ type: 'task_comment', actor: { name: 'Owner' }, target: 'Ma tâche', projectId, projectName: 'Projet test', comment: 'Bravo' })

    await request(app).post(`/api/projects/${projectId}/leave`).set('Authorization', `Bearer ${memberToken}`)
    const [after] = await list()
    expect(after).toMatchObject({ type: 'task_comment', comment: null, projectId: null, projectName: null })
  })
})
