import { q, many } from '../db/pool'
import { env } from '../config/env'
import { fail } from '../core/http-error'
import { logger } from '../logger'
import type { DbUser } from '../models/User.model'
import { M_LANGS, MAIL_KEYS, defaultMailText, mailVars, mailFill, mlang, mt, roleText, setMailOverrides, type MLang } from '../lib/mail-i18n'
import { MAIL_TEMPLATES, MAIL_TEMPLATE_KEYS, SAMPLE_VARS } from '../lib/mail-templates'
import { audit } from './audit.service'
import { mailLayout, sendMail } from './mail.service'

const MAX_LEN = 1000

/** (Re)charge les textes personnalisés en mémoire : mt() est synchrone. */
export async function loadMailOverrides() {
  const rows = await many<{ lang: string; key: string; text: string }>('SELECT lang, key, text FROM mail_templates', [])
  setMailOverrides(rows)
}

/** Rafraîchit périodiquement (plusieurs instances du backend) ; ne bloque jamais le démarrage. */
export function startMailOverrideRefresh() {
  const run = () => loadMailOverrides().catch((e) => logger.error({ err: e }, 'chargement des modèles de mail'))
  void run()
  setInterval(run, 60_000).unref()
}

export async function listMailTemplates() {
  const custom = await many<{ lang: string; key: string; text: string; updated_at: string }>('SELECT lang, key, text, updated_at FROM mail_templates', [])
  const byKey = new Map(custom.map((c) => [c.lang + '|' + c.key, c]))
  return {
    langs: M_LANGS,
    templates: MAIL_TEMPLATES.map((tpl) => ({
      id: tpl.id,
      items: tpl.keys.map((key) => ({
        key,
        vars: mailVars(key),
        values: Object.fromEntries(M_LANGS.map((l) => {
          const c = byKey.get(l + '|' + key)
          return [l, { default: defaultMailText(l, key) ?? '', custom: c ? c.text : null }]
        })),
      })),
    })),
  }
}

function checkTarget(lang: string, key: string): MLang {
  if (!M_LANGS.includes(lang as MLang)) fail(400, 'Langue inconnue')
  if (!MAIL_KEYS.includes(key) || !MAIL_TEMPLATE_KEYS.includes(key)) fail(404, 'Texte inconnu')
  return lang as MLang
}

/** Un texte valide : une ligne, longueur raisonnable, uniquement les variables {x} prévues pour cette clé. */
export function validateMailText(key: string, raw: unknown): string {
  const text = String(raw ?? '').trim()
  if (!text) fail(400, 'Le texte ne peut pas être vide')
  if (text.length > MAX_LEN) fail(400, `Texte trop long (${MAX_LEN} caractères maximum)`)
  if (/[\r\n]/.test(text)) fail(400, 'Le texte doit tenir sur une seule ligne')
  const allowed = new Set(mailVars(key))
  const unknown = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((v) => !allowed.has(v))
  if (unknown.length) fail(400, `Variable inconnue : {${[...new Set(unknown)].join('}, {')}}` + (allowed.size ? ` — disponibles : {${[...allowed].join('}, {')}}` : ' — aucune variable disponible pour ce texte'))
  return text
}

export async function saveMailTemplate(actor: DbUser, lang: string, key: string, raw: unknown) {
  const l = checkTarget(lang, key)
  const text = validateMailText(key, raw)
  if (text === defaultMailText(l, key)) {
    await q('DELETE FROM mail_templates WHERE lang=$1 AND key=$2', [l, key])
  } else {
    await q(`INSERT INTO mail_templates (lang,key,text,updated_by,updated_at) VALUES ($1,$2,$3,$4,now())
      ON CONFLICT (lang,key) DO UPDATE SET text=EXCLUDED.text, updated_by=EXCLUDED.updated_by, updated_at=now()`, [l, key, text, actor.id])
  }
  await audit(actor, 'mail_template', `${l} · ${key}`)
  await loadMailOverrides()
}

export async function resetMailTemplate(actor: DbUser, lang: string, key: string) {
  const l = checkTarget(lang, key)
  await q('DELETE FROM mail_templates WHERE lang=$1 AND key=$2', [l, key])
  await audit(actor, 'mail_template_reset', `${l} · ${key}`)
  await loadMailOverrides()
}

type Draft = Record<string, unknown> | null | undefined

/** Construit l'aperçu d'un modèle dans une langue (brouillons non enregistrés pris en compte). */
export function renderMailTemplate(id: string, lang: string, draft?: Draft) {
  const tpl = MAIL_TEMPLATES.find((x) => x.id === id)
  if (!tpl) fail(404, 'Modèle inconnu')
  const l = mlang(lang)
  const tx = (key: string, vars: Record<string, string | number> = {}) => {
    const d = draft && typeof draft[key] === 'string' && (draft[key] as string).trim() ? (draft[key] as string) : null
    return d != null ? mailFill(d, { ...SAMPLE_VARS, ...vars }) : mt(l, key, { ...SAMPLE_VARS, ...vars })
  }
  const has = (k: string) => tpl.keys.includes(k)
  const subject = has(id + '.s') ? tx(id + '.s') : tx('cta')
  let intro = has(id + '.i') ? tx(id + '.i') : ''
  if (id === 'tFollow') intro = tx('tFollow.i', { what: tx('tf.status', { status: tx('st.in_progress') }) })
  if (id === 'invNew') intro = tx('invNew.i', { role: roleText(l, 'member') })
  const rows: [string, string][] = id === 'common'
    ? [[tx('r.project'), SAMPLE_VARS.project as string], [tx('r.task'), SAMPLE_VARS.title as string], [tx('r.assignee'), SAMPLE_VARS.assignee as string], [tx('r.status'), tx('st.in_progress')], [tx('r.due'), '2026-12-25'], [tx('r.priority'), 'P1']]
    : [[tx('r.project'), SAMPLE_VARS.project as string], [tx('r.task'), SAMPLE_VARS.title as string]]
  if (id === 'tFollow') rows.push([tx('tf.by'), SAMPLE_VARS.actor as string], [tx('tf.comment.label'), SAMPLE_VARS.text as string])
  const ctaText = has(id + '.cta') ? tx(id + '.cta') : tx('cta')
  const footer = has(id + '.footer') ? tx(id + '.footer') : tx('footer')
  const opts = { lang: l, title: subject, intro: intro || undefined, rows, ctaText, ctaUrl: env.webUrl, footer }
  return { subject, html: mailLayout(opts), opts }
}

/** Envoie l'aperçu à l'admin qui le demande (jamais à un autre destinataire). */
export async function sendMailTemplateTest(actor: DbUser, id: string, lang: string, draft?: Draft) {
  if (!env.mailOn) fail(503, 'Envoi d’e-mails non configuré sur ce serveur.')
  if (!actor.email) fail(400, 'Votre compte n’a pas d’adresse e-mail')
  const { subject, opts } = renderMailTemplate(id, lang, draft)
  await sendMail(actor.email, '[TEST] ' + subject, opts)
  await audit(actor, 'mail_template_test', `${mlang(lang)} · ${id}`)
}
