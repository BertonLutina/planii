import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { Ic } from '@/components/ui'
import { t } from '@/lib/i18n'
import { usePv } from '@/theme/ThemeProvider'

export const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/

/* Saisie d'adresses e-mail façon Outlook : « , » « ; » espace ou « Terminé » transforme la saisie
   en pastille avec une croix. Le collage de plusieurs adresses d'un coup est pris en charge. */
export function EmailChips({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const pv = usePv()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const input = useRef<TextInput>(null)

  /** Ajoute les adresses du texte ; renvoie ce qui reste (invalide) dans le champ. */
  function commit(raw: string): string {
    const parts = raw.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)
    const next = [...value]
    const bad: string[] = []
    for (const e of parts) {
      if (!EMAIL_RE.test(e)) { bad.push(e); continue }
      if (!next.includes(e)) next.push(e)
    }
    if (next.length !== value.length) onChange(next)
    setErr(bad.length ? t('guest.invalid', { e: bad[0] }) : '')
    return bad.join(' ')
  }

  function onChangeText(v: string) {
    // Un séparateur tapé ou collé valide ce qui précède.
    if (/[,;\n]|\s$/.test(v) && v.trim().length > 1) { setText(commit(v)); return }
    setText(v.replace(/[,;\n]/g, ''))
    if (err) setErr('')
  }

  return (
    <View style={s.fld}>
      <Text style={[s.lbl, { color: pv.muted }]}>{label}</Text>
      <Pressable onPress={() => input.current?.focus()} style={[s.box, { borderColor: err ? pv.dg : pv.line2, backgroundColor: pv.raised }]}>
        {value.map((e) => (
          <View key={e} style={[s.chip, { backgroundColor: pv.accBg }]}>
            <Text style={[s.chipTxt, { color: pv.accFg }]} numberOfLines={1}>{e}</Text>
            <Pressable
              onPress={() => onChange(value.filter((x) => x !== e))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('guest.remove', { e })}
            >
              <Ic name="x" s={14} c={pv.accFg} />
            </Pressable>
          </View>
        ))}
        <TextInput
          ref={input}
          value={text}
          onChangeText={onChangeText}
          onSubmitEditing={() => { if (text.trim()) setText(commit(text)) }}
          onBlur={() => { if (text.trim()) setText(commit(text)) }}
          onKeyPress={(e) => { if (e.nativeEvent.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)) }}
          placeholder={value.length ? '' : t('guest.ph')}
          placeholderTextColor={pv.hint}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          blurOnSubmit={false}
          returnKeyType="done"
          style={[s.input, { color: pv.text }]}
        />
      </Pressable>
      {!!err && <Text style={[s.err, { color: pv.dg }]}>{err}</Text>}
      <Text style={[s.hint, { color: pv.hint }]}>{t('guest.hint')}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  fld: { marginBottom: 16 },
  lbl: { fontSize: 13.5, fontWeight: '700', marginBottom: 8 },
  box: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, minHeight: 48, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderRadius: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', paddingLeft: 10, paddingRight: 8, paddingVertical: 5, borderRadius: 999 },
  chipTxt: { fontSize: 13.5, fontWeight: '700', flexShrink: 1 },
  input: { flexGrow: 1, minWidth: 140, fontSize: 15, paddingVertical: 6 },
  err: { fontSize: 13.5, fontWeight: '600', marginTop: 6 },
  hint: { fontSize: 12.5, marginTop: 6 },
})
