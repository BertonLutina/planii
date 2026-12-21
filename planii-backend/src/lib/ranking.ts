/**
 * Indice de classement d'une équipe (0–100). Fonction pure : aucune base de données ici.
 *
 *   indice = 100 × (40 % production + 30 % fiabilité + 15 % régularité + 15 % collaboration)
 *
 *  - production    : valeur du travail terminé (priorité × effort × ponctualité × récence),
 *                    sans retours en arrière, ramenée à la taille de l'équipe.
 *  - fiabilité     : part (pondérée) des tâches échues qui sont faites, moins les tâches rouvertes.
 *  - régularité    : semaines actives sur les 8 dernières (ou depuis la création du projet).
 *  - collaboration : part des membres qui ont terminé au moins une tâche.
 */
export const RANK = {
  W_PROD: 0.4, W_REL: 0.3, W_REG: 0.15, W_COL: 0.15,
  /** Une tâche terminée perd la moitié de sa valeur tous les 30 jours. */
  HALF_LIFE_DAYS: 30,
  /** Au-delà, une tâche terminée ne compte plus. */
  WINDOW_DAYS: 120,
  /** Équipe de référence : la production vaut 0,5 quand elle égale K. */
  K: 150,
  /** Les grandes équipes sont avantagées, mais sous-linéairement. */
  SIZE_EXP: 0.75,
  /** 1ʳᵉ tâche du jour à 100 %, 2ᵉ à 85 %, etc. (contre le découpage artificiel). */
  DAILY_DECAY: 0.85,
  /** Pseudo-observations qui évitent qu'un « 1 sur 1 » donne 100 %. */
  PRIOR_WEIGHT: 4, PRIOR_RATE: 0.7,
  MAX_REWORK: 0.5,
  WEEKS: 8,
} as const

export interface RankTask {
  assigneeId?: string | null
  priority: number
  estHours?: number | null
  /** AAAA-MM-JJ */
  due?: string | null
  done: boolean
  doneAt?: Date | string | null
}

export interface TeamScoreInput {
  members: number
  tasks: RankTask[]
  /** Nombre de tâches rouvertes dans la fenêtre. */
  reopens: number
  createdAt?: Date | string | null
}

export interface TeamScore {
  /** 0–100, entier. */
  index: number
  production: number
  reliability: number
  regularity: number
  collaboration: number
  /** Part de travail rouvert (0–0,5). */
  rework: number
  /** Tâches terminées comptées dans la fenêtre. */
  counted: number
}

const PRIORITY_W: Record<number, number> = { 1: 3, 2: 2.5, 3: 2, 4: 1.5, 5: 1.2, 6: 1 }
const prioW = (p: number) => PRIORITY_W[Math.round(p)] ?? 1
/** Proportionnel aux heures (donc découper une tâche ne rapporte pas plus) ; 1 sans estimation. */
const effortW = (h?: number | null) => (h == null || !(Number(h) > 0) ? 1 : Math.min(2.7, Math.max(0.3, Number(h) / 3)))

const dayNum = (s: string | Date): number => {
  const iso = s instanceof Date ? s.toISOString() : /^\d{4}-\d{2}-\d{2}/.test(String(s)) ? String(s) : new Date(s).toISOString()
  return Math.floor(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / 86400000)
}

/** Ponctualité : avance jusqu'à ×1,2 ; à l'heure ×1 ; −12 %/jour de retard (min ×0,3) ; sans échéance ×0,8. */
export function timeliness(due: string | null | undefined, doneDay: number): number {
  if (!due) return 0.8
  const delta = dayNum(due) - doneDay
  if (delta > 0) return 1 + 0.2 * Math.min(1, delta / 3)
  if (delta === 0) return 1
  return Math.max(0.3, 1 + 0.12 * delta)
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const r2 = (x: number) => Math.round(x * 100) / 100

export function computeTeamScore(input: TeamScoreInput, now: Date = new Date()): TeamScore {
  const today = dayNum(now)
  const members = Math.max(1, input.members)

  // — Tâches terminées dans la fenêtre —
  const doneIn = input.tasks.filter((t) => t.done && t.doneAt && today - dayNum(t.doneAt) <= RANK.WINDOW_DAYS)
  const counted = doneIn.length
  if (!counted) return { index: 0, production: 0, reliability: 0, regularity: 0, collaboration: 0, rework: 0, counted: 0 }

  const rework = Math.min(RANK.MAX_REWORK, input.reopens / counted)

  // — Production : valeur de chaque tâche, rendements décroissants par personne et par jour —
  const groups = new Map<string, number[]>()
  for (const t of doneIn) {
    const dd = dayNum(t.doneAt!)
    const age = Math.max(0, today - dd)
    const v = 10 * prioW(t.priority) * effortW(t.estHours) * timeliness(t.due, dd) * Math.pow(0.5, age / RANK.HALF_LIFE_DAYS)
    const k = `${t.assigneeId || '-'}|${dd}`
    ;(groups.get(k) || groups.set(k, []).get(k)!).push(v)
  }
  let value = 0
  for (const vs of groups.values()) vs.sort((a, b) => b - a).forEach((v, i) => { value += v * Math.pow(RANK.DAILY_DECAY, i) })
  value *= 1 - rework
  const perHead = value / Math.pow(members, RANK.SIZE_EXP)
  const production = perHead / (perHead + RANK.K)

  // — Fiabilité : tâches échues faites / échues (pondérées par priorité × effort) —
  let dueW = 0, doneW = 0
  for (const t of input.tasks) {
    if (!t.due) continue
    const dn = dayNum(t.due)
    if (dn > today || today - dn > RANK.WINDOW_DAYS) continue
    const w = prioW(t.priority) * effortW(t.estHours)
    dueW += w
    if (t.done) doneW += w
  }
  const rate = (doneW + RANK.PRIOR_RATE * RANK.PRIOR_WEIGHT) / (dueW + RANK.PRIOR_WEIGHT)
  const reliability = clamp01(rate * (1 - rework))

  // — Régularité : semaines actives sur les 8 dernières (au plus l'âge du projet) —
  const weeks = new Set(doneIn.filter((t) => today - dayNum(t.doneAt!) < RANK.WEEKS * 7).map((t) => Math.floor((today - dayNum(t.doneAt!)) / 7)))
  const ageWeeks = input.createdAt ? Math.ceil((today - dayNum(input.createdAt) + 1) / 7) : RANK.WEEKS
  const regularity = clamp01(weeks.size / Math.min(RANK.WEEKS, Math.max(1, ageWeeks)))

  // — Collaboration : membres qui ont terminé quelque chose —
  const active = new Set(doneIn.map((t) => t.assigneeId).filter(Boolean))
  const collaboration = clamp01(active.size / members)

  const index = Math.round(100 * (RANK.W_PROD * production + RANK.W_REL * reliability + RANK.W_REG * regularity + RANK.W_COL * collaboration))
  return { index, production: r2(production), reliability: r2(reliability), regularity: r2(regularity), collaboration: r2(collaboration), rework: r2(rework), counted }
}
