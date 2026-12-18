import { describe, expect, it } from 'vitest'
import { buildIcs, icsFilename } from '../src/lib/ics'

describe('ics', () => {
  const ics = buildIcs({ id: 'abc', title: 'Point; équipe, étape 1', description: 'Ligne 1\nLigne 2', date: '2026-12-20', timeStart: '09:30', timeEnd: '10:15', projectName: 'Planii' })
  it('produit un événement valide aux heures locales', () => {
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART:20261220T093000')
    expect(ics).toContain('DTEND:20261220T101500')
    expect(ics).toContain('UID:abc@planii.app')
    expect(ics).toContain('SUMMARY:Point' + String.fromCharCode(92) + '; équipe' + String.fromCharCode(92) + ', étape 1')
    expect(ics).toContain('\r\n')
  })
  it('plie les lignes longues à 75 octets', () => {
    const long = buildIcs({ id: 'x', title: 'a'.repeat(200), date: '2026-12-20', timeStart: '09:00', timeEnd: '10:00' })
    for (const l of long.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75)
  })
  it('nettoie le nom de fichier', () => {
    expect(icsFilename('Réunion été / 2026')).toBe('Reunion-ete-2026.ics')
  })
})

describe('ics annulation', () => {
  it('marque l’événement comme annulé, sans rappel', () => {
    const ics = buildIcs({ id: 'abc', title: 'Point', date: '2026-12-20', timeStart: '09:00', timeEnd: '10:00' }, { method: 'CANCEL' })
    expect(ics).toContain('METHOD:CANCEL')
    expect(ics).toContain('STATUS:CANCELLED')
    expect(ics).not.toContain('VALARM')
  })
})
