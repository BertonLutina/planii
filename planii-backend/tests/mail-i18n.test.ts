import { describe, expect, it } from 'vitest'
import { M_LANGS, MAIL_KEYS, defaultMailText, mailFill, mt, roleText, statusText } from '../src/lib/mail-i18n'
import { MAIL_TEMPLATE_KEYS } from '../src/lib/mail-templates'
import { mailLayout } from '../src/services/mail.service'

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

describe('mail translations', () => {
  it('has every key in every language, with the same {variables}', () => {
    for (const lang of M_LANGS) {
      for (const key of MAIL_KEYS) {
        const text = defaultMailText(lang, key)
        expect(text, `${lang} · ${key} manquant`).toBeTruthy()
        expect(vars(text!), `${lang} · ${key} : variables différentes du français`).toBe(vars(defaultMailText('fr', key)!))
      }
    }
  })

  it('never leaves French text in another language (subjects and sentences)', () => {
    for (const lang of M_LANGS.filter((l) => l !== 'fr')) {
      for (const key of MAIL_KEYS.filter((k) => /\.(s|i|cta|footer)$|^(footer|cta)$/.test(k))) {
        expect(defaultMailText(lang, key), `${lang} · ${key} est resté en français`).not.toBe(defaultMailText('fr', key))
      }
    }
  })

  it('lists every key in exactly one editable template of the admin catalog', () => {
    expect([...MAIL_TEMPLATE_KEYS].sort()).toEqual([...MAIL_KEYS].sort())
    expect(new Set(MAIL_TEMPLATE_KEYS).size).toBe(MAIL_TEMPLATE_KEYS.length)
  })

  it('answers in the recipient language, never French for a Dutch or English user', () => {
    expect(mt('nl', 'tAssign.s', { title: 'X' })).toBe('Taak toegewezen: X')
    expect(mt('en', 'tAssign.s', { title: 'X' })).toBe('Task assigned: X')
    expect(mt('fr', 'tAssign.s', { title: 'X' })).toBe('Tâche attribuée : X')
    expect(mt('nl', 'tFollow.s', { title: 'X' })).not.toMatch(/Suivi/)
  })

  it('fills {variables} in one pass (a value containing {x} is not substituted again)', () => {
    expect(mailFill('{a} / {b}', { a: '{b}', b: 'ok' })).toBe('{b} / ok')
  })

  it('translates default statuses and roles, keeps custom ones', () => {
    expect(statusText('nl', 'in_progress', 'En cours')).toBe('Bezig')
    expect(statusText('en', 'done', 'Terminé')).toBe('Done')
    expect(statusText('nl', 'review', 'À valider par Anne')).toBe('À valider par Anne')
    expect(roleText('nl', 'client')).toBe('Klant')
    expect(roleText('en', 'lead')).toBe('lead')
  })

  it('puts the recipient language in the footer and the html lang attribute', () => {
    const nl = mailLayout({ lang: 'nl', title: 'T' })
    expect(nl).toContain('<html lang="nl">')
    expect(nl).toContain(mt('nl', 'footer'))
    expect(nl).not.toContain('Vous recevez')
    expect(mailLayout({ lang: 'en', title: 'T' })).toContain('You are receiving this email')
  })
})
