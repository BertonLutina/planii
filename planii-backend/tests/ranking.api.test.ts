import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

describe('ranking score in the projects list', () => {
  let token = '', ownerId = '', busy = '', idle = ''
  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    ownerId = uid(); busy = uid(); idle = uid()
    const pass = bcrypt.hashSync('secret123', 10)
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4)', [ownerId, 'Owner', 'owner@planii.app', pass])
    for (const [id, name] of [[busy, 'Équipe active'], [idle, 'Équipe vide']]) {
      await q('INSERT INTO projects (id,name,type,owner_id) VALUES ($1,$2,$3,$4)', [id, name, 'group', ownerId])
      await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4)', [uid(), id, ownerId, 'owner'])
    }
    for (let i = 0; i < 5; i++) {
      await q(`INSERT INTO tasks (id,project_id,title,assignee_id,created_by,due,done,done_at,priority,est_hours,status_key)
               VALUES ($1,$2,$3,$4,$4,$5,true,now() - ($6 || ' days')::interval,1,3,'done')`,
        [uid(), busy, 'T' + i, ownerId, new Date(Date.now() + 86400000).toISOString().slice(0, 10), String(i * 3)])
    }
    token = UserView.signToken({ id: ownerId, name: 'Owner', email: 'owner@planii.app', pass_hash: pass } as never)
  })

  it('returns a score for every project, higher for the one that finished work', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await request(app).get('/api/projects').set('Authorization', `Bearer ${token}`)
    expect(r.status).toBe(200)
    const list = (r.body.projects || r.body.items || r.body) as { id: string; score: { index: number; counted: number } }[]
    const a = list.find((p) => p.id === busy)!, b = list.find((p) => p.id === idle)!
    expect(a.score.counted).toBe(5)
    expect(a.score.index).toBeGreaterThan(0)
    expect(b.score.index).toBe(0)
  })
})
