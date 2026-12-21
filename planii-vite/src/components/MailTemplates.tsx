import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { toast, toastErr } from '@/lib/ui'
import { LANGS, getLang, t as tt } from '@/lib/i18n'
import { Ic } from './Icon'

interface Item { key: string; vars: string[]; values: Record<string, { default: string; custom: string | null }> }
interface Tpl { id: string; items: Item[] }
interface Data { langs: string[]; templates: Tpl[] }
interface Preview { subject: string; html: string }

const dk = (lang: string, key: string) => lang + '|' + key
/** Étiquette d'un texte selon la fin de sa clé (objet, message, bouton, pied de page…). */
const kind = (key: string) => key.endsWith('.s') ? tt('mt.subject') : key.endsWith('.i') ? tt('mt.message') : key === 'cta' || key.endsWith('.cta') ? tt('mt.button') : key === 'footer' || key.endsWith('.footer') ? tt('mt.footer') : tt('mt.label')

/** Espace admin › Modèles d'e-mails : tous les textes des mails, par langue, modifiables avec aperçu et envoi de test. */
export function MailTemplates() {
  const [data, setData] = useState<Data | null>(null)
  const [lang, setLang] = useState<string>(() => getLang())
  const [tplId, setTplId] = useState('tAssign')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const fields = useRef<Record<string, HTMLTextAreaElement | null>>({})

  const load = useCallback(async () => {
    try { setData(await api('GET', '/admin/mail-templates')) } catch (e: any) { toastErr(e.message) }
  }, [])
  useEffect(() => { void load() }, [load])

  const tpl = useMemo(() => data?.templates.find((x) => x.id === tplId) || data?.templates[0], [data, tplId])
  const saved = (it: Item) => it.values[lang]?.custom ?? it.values[lang]?.default ?? ''
  const value = (it: Item) => drafts[dk(lang, it.key)] ?? saved(it)
  const isDirty = (it: Item) => dk(lang, it.key) in drafts && drafts[dk(lang, it.key)] !== saved(it)
  const dirtyItems = (tp: Tpl | undefined) => (tp?.items || []).filter(isDirty)
  const tplDirty = (tp: Tpl) => tp.items.some(isDirty)
  const tplCustom = (tp: Tpl) => tp.items.some((it) => it.values[lang]?.custom != null)

  // Brouillons du modèle courant, envoyés avec la demande d'aperçu (jamais enregistrés par l'aperçu).
  const draftTexts = () => Object.fromEntries(dirtyItems(tpl).map((it) => [it.key, drafts[dk(lang, it.key)]]))

  useEffect(() => {
    if (!tpl) return
    const id = window.setTimeout(async () => {
      try { setPreview(await api('POST', `/admin/mail-templates/${tpl.id}/preview`, { lang, texts: draftTexts() })) } catch { setPreview(null) }
    }, 350)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpl?.id, lang, drafts, data])

  function edit(it: Item, v: string) { setDrafts((d) => ({ ...d, [dk(lang, it.key)]: v.replace(/[\r\n]+/g, ' ') })) }
  function insertVar(it: Item, v: string) {
    const el = fields.current[it.key]
    const cur = value(it)
    const at = el ? el.selectionStart ?? cur.length : cur.length
    const end = el ? el.selectionEnd ?? at : at
    edit(it, cur.slice(0, at) + '{' + v + '}' + cur.slice(end))
    window.setTimeout(() => { el?.focus(); const p = at + v.length + 2; el?.setSelectionRange(p, p) }, 0)
  }
  const resetDefault = (it: Item) => setDrafts((d) => ({ ...d, [dk(lang, it.key)]: it.values[lang]?.default ?? '' }))

  async function save() {
    const items = dirtyItems(tpl)
    if (!items.length) return
    setBusy(true)
    try {
      for (const it of items) await api('PUT', `/admin/mail-templates/${lang}/${encodeURIComponent(it.key)}`, { text: drafts[dk(lang, it.key)] })
      setDrafts((d) => { const n = { ...d }; for (const it of items) delete n[dk(lang, it.key)]; return n })
      await load()
      toast(tt('mt.saved'))
    } catch (e: any) { toastErr(e.message) } finally { setBusy(false) }
  }
  async function sendTest() {
    if (!tpl) return
    setBusy(true)
    try { await api('POST', `/admin/mail-templates/${tpl.id}/test`, { lang, texts: draftTexts() }); toast(tt('mt.testSent')) }
    catch (e: any) { toastErr(e.message) } finally { setBusy(false) }
  }

  if (!data || !tpl) return <div className="empty">{tt('common.loading')}</div>
  const nDirty = dirtyItems(tpl).length
  return (
    <div className="mt-page">
      <p className="mt-intro">{tt('mt.intro')}</p>
      <div className="viewseg mt-langs" role="tablist" aria-label={tt('mt.language')}>
        {LANGS.map((l) => <button key={l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)} title={l.label}>{l.flag} {l.code.toUpperCase()}</button>)}
      </div>
      <div className="mt-wrap">
        <nav className="mt-list" aria-label={tt('mt.templates')}>
          {data.templates.map((x) => (
            <button key={x.id} className={x.id === tpl.id ? 'on' : ''} onClick={() => setTplId(x.id)}>
              <span>{tt('mt.t.' + x.id)}</span>
              {tplDirty(x) ? <i className="mt-dot warn" title={tt('mt.unsaved')} /> : tplCustom(x) ? <i className="mt-dot" title={tt('mt.customized')} /> : null}
            </button>
          ))}
        </nav>
        <div className="mt-editor">
          <div className="card">
            <h3 className="mt-h">{tt('mt.t.' + tpl.id)}</h3>
            <p className="mt-when">{tt('mt.d.' + tpl.id)}</p>
            {tpl.items.map((it) => {
              const v = value(it)
              const ref = it.values.fr?.default
              return (
                <div className="field mt-field" key={it.key}>
                  <label htmlFor={'mt-' + it.key}>{kind(it.key)} <code className="mt-key">{it.key}</code>{it.values[lang]?.custom != null && <span className="chip sm mt-badge">{tt('mt.customized')}</span>}</label>
                  <textarea id={'mt-' + it.key} ref={(el) => { fields.current[it.key] = el }} rows={v.length > 90 ? 3 : 2} value={v} maxLength={1000} onChange={(e) => edit(it, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
                  <div className="mt-meta">
                    {it.vars.length > 0 && <span className="mt-vars">{tt('mt.vars')} {it.vars.map((x) => <button type="button" className="chip sm" key={x} onClick={() => insertVar(it, x)} title={tt('mt.insert')}>{'{' + x + '}'}</button>)}</span>}
                    {v !== (it.values[lang]?.default ?? '') && <button type="button" className="mt-link" onClick={() => resetDefault(it)}>{tt('mt.reset')}</button>}
                  </div>
                  {lang !== 'fr' && ref && <div className="mt-ref">FR : {ref}</div>}
                </div>
              )
            })}
            <div className="sheet-actions">
              <button className="btn primary" disabled={busy || !nDirty} onClick={save}>{nDirty ? tt('mt.saveN', { n: nDirty }) : tt('mt.save')}</button>
              <button className="btn ghost" disabled={busy} onClick={sendTest}><Ic name="inbox" s={15} /> {tt('mt.test')}</button>
            </div>
          </div>
          <div className="card">
            <div className="mt-prev-h"><b>{tt('mt.preview')}</b>{preview && <span className="mt-subj">{preview.subject}</span>}</div>
            {preview ? <iframe className="mt-frame" title={tt('mt.preview')} sandbox="" srcDoc={preview.html} /> : <div className="empty">{tt('common.loading')}</div>}
          </div>
        </div>
      </div>
    </div>
  )
}
