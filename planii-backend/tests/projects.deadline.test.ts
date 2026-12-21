import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app'
import { q, one } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import * as UserView from '../src/views/User.view'
import { dbAvailable, resetDb } from './setup'

const app = createApp()

/** Date de livraison dépassée : le propriétaire (et un chef de projet) peut la repousser ; personne d'autre. */
describe('project delivery date', () => {
  let projectId = ''
  const tok: Record<string, string> = {}

  beforeEach(async () => {
    if (!dbAvailable) return
    await resetDb()
    const pass = bcrypt.hashSync('secret123', 10)
    const ids = { owner: uid(), lead: uid(), member: uid() }
    projectId = uid()
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4),($5,$6,$7,$8),($9,$10,$11,$12)', [
      ids.owner, 'Owner', 'o@planii.app', pass, ids.lead, 'Lead', 'l@planii.app', pass, ids.member, 'Member', 'm@planii.app', pass,
    ])
    await q('INSERT INTO projects (id,name,type,owner_id,deadline) VALUES ($1,$2,$3,$4,$5)', [projectId, 'Projet', 'team', ids.owner, '2020-01-31'])
    await q('INSERT INTO memberships (id,project_id,user_id,role) VALUES ($1,$2,$3,$4),($5,$2,$6,$7),($8,$2,$9,$10)', [
      uid(), projectId, ids.owner, 'owner', uid(), ids.lead, 'lead', uid(), ids.member, 'provider',
    ])
    for (const [k, id, email] of [['owner', ids.owner, 'o@planii.app'], ['lead', ids.lead, 'l@planii.app'], ['member', ids.member, 'm@planii.app']] as const) {
      tok[k] = UserView.signToken({ id, name: k, email, pass_hash: pass } as never)
    }
  })

  const patch = (who: string, body: Record<string, unknown>) =>
    request(app).patch(`/api/projects/${projectId}`).set('Authorization', `Bearer ${tok[who]}`).send(body)
  const deadline = async () => (await one<{ deadline: string | null }>('SELECT deadline FROM projects WHERE id=$1', [projectId]))!.deadline

  it('lets the owner push an expired delivery date further', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const r = await patch('owner', { deadline: '2030-06-30' })
    expect(r.status).toBe(200)
    expect(await deadline()).toBe('2030-06-30')
  })

  it('lets a project lead change only the delivery date', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    expect((await patch('lead', { deadline: '2031-01-15' })).status).toBe(200)
    expect(await deadline()).toBe('2031-01-15')
    expect((await patch('lead', { name: 'Renommé' })).status).toBe(403)
    expect((await patch('lead', { deadline: '2031-02-01', name: 'Renommé' })).status).toBe(403)
    expect(await deadline()).toBe('2031-01-15')
  })

  it('refuses other members, bad dates and closed projects; null removes the date', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    expect((await patch('member', { deadline: '2031-01-15' })).status).toBe(403)
    expect((await patch('owner', { deadline: 'demain' })).status).toBe(400)
    expect(await deadline()).toBe('2020-01-31')
    expect((await patch('owner', { deadline: null })).status).toBe(200)
    expect(await deadline()).toBeNull()
    await q(`UPDATE projects SET status='done', done_at=now() WHERE id=$1`, [projectId])
    expect((await patch('owner', { deadline: '2031-01-15' })).status).toBe(423)
  })
})
