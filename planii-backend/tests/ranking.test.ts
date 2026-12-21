import { describe, expect, it } from 'vitest'
import { computeTeamScore, timeliness, type RankTask } from '../src/lib/ranking'

const NOW = new Date('2026-12-21T12:00:00Z')
const day = (offset: number) => new Date(NOW.getTime() - offset * 86400000).toISOString().slice(0, 10)

/** n tâches terminées, réparties sur les `spread` derniers jours, `lateBy` > 0 = en retard, < 0 = en avance. */
function done(n: number, o: { who: string[]; spread: number; lateBy: number; hours?: number; prio?: number; maxPerDay?: number }): RankTask[] {
  const out: RankTask[] = []
  for (let i = 0; i < n; i++) {
    const ago = Math.floor((i * o.spread) / n)
    out.push({ assigneeId: o.who[i % o.who.length], priority: o.prio ?? 3, estHours: o.hours ?? 2, done: true, doneAt: day(ago) + 'T10:00:00Z', due: day(ago + o.lateBy) })
  }
  return out
}
const open = (n: number, dueAgo: number): RankTask[] => Array.from({ length: n }, () => ({ assigneeId: 'a', priority: 3, estHours: 2, done: false, due: day(dueAgo) }))

describe('team ranking score', () => {
  const alpha = computeTeamScore({
    members: 8, reopens: 10, createdAt: day(90),
    tasks: [...done(20, { who: ['a', 'b', 'c', 'd'], spread: 80, lateBy: -2 }), ...done(10, { who: ['a', 'b', 'c', 'd'], spread: 80, lateBy: 0 }), ...done(40, { who: ['a', 'b', 'c', 'd'], spread: 80, lateBy: 6 }), ...open(30, 10), ...open(20, -5)],
  }, NOW)
  const beta = computeTeamScore({
    members: 3, reopens: 1, createdAt: day(60),
    tasks: [...done(14, { who: ['a', 'b', 'c'], spread: 56, lateBy: -2 }), ...done(8, { who: ['a', 'b', 'c'], spread: 56, lateBy: 0 }), ...done(4, { who: ['a', 'b', 'c'], spread: 56, lateBy: 2 }), ...open(4, -5)],
  }, NOW)
  const gamma = computeTeamScore({
    members: 4, reopens: 3, createdAt: day(60),
    tasks: [...done(38, { who: ['a'], spread: 20, lateBy: 0 }), ...open(2, -5)],
  }, NOW)

  it('ranks a regular, on-time, shared team above a big late one and a one-person one', () => {
    expect(beta.index).toBeGreaterThan(gamma.index)
    expect(gamma.index).toBeGreaterThan(alpha.index)
  })

  it('exposes the four measures, all between 0 and 1', () => {
    for (const s of [alpha, beta, gamma]) {
      for (const k of ['production', 'reliability', 'regularity', 'collaboration'] as const) expect(s[k]).toBeGreaterThanOrEqual(0), expect(s[k]).toBeLessThanOrEqual(1)
      expect(s.index).toBeGreaterThanOrEqual(0); expect(s.index).toBeLessThanOrEqual(100)
    }
    expect(gamma.collaboration).toBe(0.25)
    expect(beta.collaboration).toBe(1)
  })

  it('has no score for a team that finished nothing', () => {
    expect(computeTeamScore({ members: 3, reopens: 0, tasks: open(5, 3) }, NOW).index).toBe(0)
    expect(computeTeamScore({ members: 3, reopens: 0, tasks: [] }, NOW).index).toBe(0)
  })

  it('a high-priority task is worth more than a low one; late is worth less than early', () => {
    const one = (priority: number, due: string) => computeTeamScore({ members: 1, reopens: 0, tasks: [{ assigneeId: 'a', priority, estHours: 2, done: true, doneAt: day(1) + 'T09:00:00Z', due }] }, NOW).production
    expect(one(1, day(-1))).toBeGreaterThan(one(6, day(-1)))
    expect(one(3, day(-3))).toBeGreaterThan(one(3, day(5)))
    expect(timeliness(null, 0)).toBe(0.8)
  })

  it('does not reward splitting one big task into many tiny ones', () => {
    const big: RankTask[] = [{ assigneeId: 'a', priority: 3, estHours: 4, done: true, doneAt: day(1) + 'T09:00:00Z', due: day(1) }]
    const split: RankTask[] = Array.from({ length: 8 }, () => ({ assigneeId: 'a', priority: 3, estHours: 0.5, done: true, doneAt: day(1) + 'T09:00:00Z', due: day(1) }))
    const p = (tasks: RankTask[]) => computeTeamScore({ members: 1, reopens: 0, tasks }, NOW).production
    // même production avant écrasement : on compare l'indice de production avec une tolérance de 15 %
    expect(p(split)).toBeLessThan(p(big) * 1.15)
  })

  it('old work fades and reopened tasks cost points', () => {
    const t = (ago: number): RankTask[] => [{ assigneeId: 'a', priority: 3, estHours: 2, done: true, doneAt: day(ago) + 'T09:00:00Z', due: day(ago) }]
    const s = (ago: number, reopens = 0) => computeTeamScore({ members: 1, reopens, tasks: t(ago) }, NOW).production
    expect(s(100)).toBeLessThan(s(2))
    expect(s(2, 1)).toBeLessThan(s(2, 0))
  })
})
