import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Avatar, Button, Sheet } from '@/components/ui'
import { api } from '@/lib/api'
import { t, useI18n } from '@/lib/i18n'
import type { Appointment } from '@/lib/types'
import { useTheme } from '@/theme/ThemeProvider'
import { CheckRow } from '../controls/CheckRow'
import { errMsg, toastAfterSheet, toastErrAfterSheet } from '../lib/flow'

type Status = 'sent' | 'skipped' | 'failed' | 'cooldown' | 'off'
interface Outcome { type: 'user' | 'guest'; id?: string; name?: string; email: string; status: Status }
interface Resp { sent: number; results: Outcome[] }
const ICON: Record<Status, string> = { sent: '✓', skipped: '⚠', failed: '✗', cooldown: '⏱', off: '✗' }

/** Renvoie l'e-mail du rendez-vous (avec le .ics) à tout le monde ou aux personnes cochées — comme le web. */
export function ResendMailSheet({ a, onClose }: { a: Appointment | null; onClose: () => void }) {
  useI18n()
  const { c } = useTheme()
  const [users, setUsers] = useState<string[]>([])
  const [emails, setEmails] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<Resp | null>(null)

  useEffect(() => { if (a) { setUsers([]); setEmails([]); setRes(null); setBusy(false) } }, [a?.id])

  const guests = a?.guestEmails ?? []
  const total = (a?.participants.length ?? 0) + guests.length
  const picked = users.length + emails.length
  const flip = (list: string[], v: string, put: (x: string[]) => void) => put(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function send(everyone: boolean) {
    if (!a) return
    setBusy(true)
    try {
      const r = await api<Resp>('POST', '/appointments/' + a.id + '/resend', everyone ? {} : { userIds: users, emails })
      setRes(r)
      setBusy(false)
      if (r.sent) toastAfterSheet(t('ra.done', { n: r.sent }))
    } catch (e) {
      setBusy(false)
      onClose()
      toastErrAfterSheet(errMsg(e))
    }
  }

  return (
    <Sheet
      open={!!a}
      onClose={onClose}
      title={t('ra.title')}
      actions={res
        ? <Button label={t('pd.finish')} variant="primary" onPress={onClose} style={s.grow} />
        : (
          <>
            <Button label={t('ra.all', { n: total })} variant="primary" loading={busy} disabled={!total} onPress={() => send(true)} style={s.grow} />
            <Button label={t('ra.sel', { n: picked })} variant="secondary" disabled={busy || !picked} onPress={() => send(false)} style={s.grow} />
          </>
        )}
    >
      {res ? (
        <View style={s.results}>
          {res.results.map((o, i) => (
            <Text key={i} style={[s.row, { color: c.text }]}>
              {ICON[o.status]} <Text style={s.bold}>{o.name || o.email}</Text> <Text style={{ color: c.muted }}>— {t('ra.' + o.status)}</Text>
            </Text>
          ))}
        </View>
      ) : (
        <>
          <Text style={[s.hint, { color: c.muted }]}>{t('ra.hint', { t: a?.title ?? '' })}</Text>
          {!!a?.participants.length && <Text style={[s.label, { color: c.muted }]}>{t('ra.members')}</Text>}
          {a?.participants.map((m) => (
            <CheckRow key={m.id} label={m.name} left={<Avatar name={m.name} size={30} />} checked={users.includes(m.id)} onPress={() => flip(users, m.id, setUsers)} />
          ))}
          {guests.length > 0 && <Text style={[s.label, { color: c.muted }]}>{t('ra.guests')}</Text>}
          {guests.map((e) => <CheckRow key={e} label={e} checked={emails.includes(e)} onPress={() => flip(emails, e, setEmails)} />)}
        </>
      )}
    </Sheet>
  )
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  hint: { fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  label: { fontSize: 12.5, fontWeight: '700', marginTop: 10, marginBottom: 4 },
  results: { gap: 8 },
  row: { fontSize: 14.5, lineHeight: 20 },
  bold: { fontWeight: '700' },
})
