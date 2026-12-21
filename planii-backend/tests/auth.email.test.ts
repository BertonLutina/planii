import { beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import fs from 'node:fs'
import path from 'node:path'
import { createApp } from '../src/app'
import { q, one } from '../src/db/pool'
import { uid } from '../src/lib/utils'
import { isEmail } from '../src/lib/email'
import { dbAvailable, resetDb } from './setup'

const app = createApp()
const reg = (email: string) => request(app).post('/api/auth/register').send({ name: 'Test', email, password: 'secret123' })

describe('email address validation', () => {
  beforeEach(async () => { if (dbAvailable) await resetDb() })

  it('requires an @, a domain and an extension', () => {
    for (const bad of ['queweta.secretariat.be', 'a@b', 'a b@c.be', '@x.be', 'x@.be', 'a@b@c.be', '']) expect(isEmail(bad), bad).toBe(false)
    for (const ok of ['queweta.secretariat@gmail.com', 'a.b+c@sub.exemple.be']) expect(isEmail(ok), ok).toBe(true)
  })

  it('refuses a website instead of an email at sign-up, accepts a real address', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const bad = await reg('queweta.secretariat.be')
    expect(bad.status).toBe(400)
    expect(bad.body.error).toContain('@')
    expect((await reg('a@b')).status).toBe(400)
    expect(await one('SELECT 1 FROM users WHERE email=$1', ['queweta.secretariat.be'])).toBeFalsy()
    expect((await reg('queweta.secretariat@gmail.com')).status).toBeLessThan(300)
  })

  it('migration 016 fixes the address, and never overwrites an existing account', async (ctx) => {
    if (!dbAvailable) return ctx.skip()
    const sql = fs.readFileSync(path.join(__dirname, '../migrations/016_fix_queweta_email.sql'), 'utf8')
    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4)', [uid(), 'Queweta', 'queweta.secretariat.be', 'x'])
    await q(sql)
    expect(await one('SELECT 1 FROM users WHERE email=$1', ['queweta.secretariat@gmail.com'])).toBeTruthy()
    expect(await one('SELECT 1 FROM users WHERE email=$1', ['queweta.secretariat.be'])).toBeFalsy()

    await q('INSERT INTO users (id,name,email,pass_hash) VALUES ($1,$2,$3,$4)', [uid(), 'Autre', 'queweta.secretariat.be', 'x'])
    await q(sql)
    expect(await one('SELECT 1 FROM users WHERE email=$1', ['queweta.secretariat.be'])).toBeTruthy()
  })
})
