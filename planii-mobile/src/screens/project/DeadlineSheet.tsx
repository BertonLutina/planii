import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Banner, Button, Sheet } from '@/components/ui'
import { api } from '@/lib/api'
import { isoLocal } from '@/lib/dates'
import { t, useI18n } from '@/lib/i18n'
import type { Project } from '@/lib/types'
import { DateTimeField } from '@/screens/projects/DateTimeFields'
import { toastAfterSheet, toastErrAfterSheet } from '@/screens/profile/sheetToast'

/** Décale (ou retire) la date de livraison depuis la page du projet — surtout quand elle est dépassée.
 *  Équivalent du `DeadlineModal` web ; réservé au propriétaire et aux chefs de projet. */
export function DeadlineSheet({ open, onClose, p, late, onSaved }: { open: boolean; onClose: () => void; p: Project; late: boolean; onSaved: () => void }) {
  useI18n()
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) { setValue(p.deadline ? String(p.deadline).slice(0, 10) : ''); setBusy(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, p.id])

  const today = isoLocal(new Date())
  // Les raccourcis partent de la date actuelle, ou d'aujourd'hui si elle est dépassée.
  const from = value && value > today ? value : today
  const plus = (days: number) => { const d = new Date(from + 'T12:00:00'); d.setDate(d.getDate() + days); setValue(isoLocal(d)) }

  async function save(next: string | null) {
    setBusy(true)
    try {
      await api('PATCH', '/projects/' + p.id, { deadline: next })
      onClose()
      toastAfterSheet(t('pd.dlSaved'))
      onSaved()
    } catch (e) {
      setBusy(false)
      onClose()
      toastErrAfterSheet((e as Error).message)
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('pd.dlEdit')}
      actions={(
        <>
          <Button label={t('action.save')} variant="primary" loading={busy} disabled={!value} onPress={() => save(value)} style={s.grow} />
          <Button label={t('action.cancel')} variant="ghost" onPress={onClose} style={s.grow} />
        </>
      )}
    >
      {late && <Banner tone="warn" text={t('pd.dlLate')} />}
      <DateTimeField label={t('pd.deadline')} value={value} onChange={setValue} placeholder={t('vw.none')} />
      <View style={s.quick}>
        <Button label={t('pd.dlWeek')} variant="ghost" size="sm" onPress={() => plus(7)} />
        <Button label={t('pd.dlTwoWeeks')} variant="ghost" size="sm" onPress={() => plus(14)} />
        <Button label={t('pd.dlMonth')} variant="ghost" size="sm" onPress={() => plus(30)} />
      </View>
      {!!p.deadline && <Button label={t('pd.dlRemove')} variant="ghost" loading={busy} onPress={() => save(null)} />}
    </Sheet>
  )
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
})
