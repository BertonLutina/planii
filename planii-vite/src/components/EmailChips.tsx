import { useRef, useState } from 'react'
import { t as tt } from '@/lib/i18n'
import { Ic } from './Icon'

export const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/

/** Saisie d'adresses e-mail façon Outlook : « , » « ; » Entrée ou Tab transforme la saisie en pastille avec une croix.
 *  Le collage de plusieurs adresses d'un coup est pris en charge. */
export function EmailChips({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)

  /** Ajoute les adresses du texte ; renvoie le reste invalide (laissé dans le champ). */
  function commit(raw: string): string {
    const parts = raw.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)
    const next = [...value]
    const bad: string[] = []
    for (const e of parts) {
      if (!EMAIL_RE.test(e)) { bad.push(e); continue }
      if (!next.includes(e)) next.push(e)
    }
    if (next.length !== value.length) onChange(next)
    setErr(bad.length ? tt('guest.invalid', { e: bad[0] }) : '')
    return bad.join(' ')
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === ',' || e.key === ';' || e.key === 'Enter' || (e.key === 'Tab' && text.trim())) {
      if (text.trim() || e.key !== 'Tab') e.preventDefault()
      if (text.trim()) setText(commit(text))
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <>
      <div className="chips" onClick={() => input.current?.focus()}>
        {value.map((e) => (
          <span className="chip" key={e}>
            {e}
            <button type="button" aria-label={tt('guest.remove', { e })} onClick={(ev) => { ev.stopPropagation(); onChange(value.filter((x) => x !== e)) }}><Ic name="x" s={12} /></button>
          </span>
        ))}
        <input
          id={id} ref={input} type="text" inputMode="email" autoComplete="off" autoCapitalize="off"
          value={text} placeholder={value.length ? '' : tt('guest.ph')} aria-invalid={!!err}
          onChange={(e) => { setText(e.target.value); if (err) setErr('') }}
          onKeyDown={onKey}
          onBlur={() => { if (text.trim()) setText(commit(text)) }}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text')
            if (/[,;\s]/.test(t.trim())) { e.preventDefault(); setText(commit(text + ' ' + t)) }
          }}
        />
      </div>
      {err && <span className="pv-err" role="alert">{err}</span>}
    </>
  )
}
