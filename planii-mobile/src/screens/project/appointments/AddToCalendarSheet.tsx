import { useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { Button, Sheet } from '@/components/ui'
import { api } from '@/lib/api'
import { googleCalendarUrl, outlookCalendarUrl } from '@/lib/calendar'
import { t } from '@/lib/i18n'
import type { Appointment } from '@/lib/types'
import { useTheme } from '@/theme/ThemeProvider'
import { errMsg, toastErrAfterSheet } from '../lib/flow'

/* « Ajouter à l'agenda » : le fichier .ics s'ouvre via un lien signé de 10 min
   (le système propose Calendrier / Google Agenda / Outlook), ou Google et
   Outlook.com directement. */
export function AddToCalendarSheet({ a, projectName, onClose }: { a: Appointment | null; projectName?: string; onClose: () => void }) {
  const { c } = useTheme()
  const [busy, setBusy] = useState(false)

  async function openIcs() {
    if (!a) return
    setBusy(true)
    try {
      const { url } = await api<{ url: string }>('POST', '/appointments/' + a.id + '/ics-link')
      onClose()
      await Linking.openURL(url)
    } catch (e) {
      onClose()
      toastErrAfterSheet(errMsg(e) || t('cal.fail'))
    } finally { setBusy(false) }
  }

  const open = (url: string) => { onClose(); Linking.openURL(url).catch(() => {}) }

  return (
    <Sheet open={!!a} onClose={onClose} title={t('cal.add')} placement="center">
      <Text style={[s.hint, { color: c.muted }]}>{t('cal.hint')}</Text>
      <View style={s.list}>
        <Button label={t('cal.ics')} icon="calendar" variant="primary" block loading={busy} onPress={openIcs} />
        <Button label={t('cal.google')} block onPress={() => a && open(googleCalendarUrl(a, projectName))} />
        <Button label={t('cal.outlook')} block onPress={() => a && open(outlookCalendarUrl(a, projectName))} />
      </View>
    </Sheet>
  )
}

const s = StyleSheet.create({
  hint: { fontSize: 13.5, lineHeight: 19, marginBottom: 12 },
  list: { gap: 8 },
})
