import { many } from '../db/pool'
import { computeTeamScore, RANK, type RankTask, type TeamScore } from '../lib/ranking'

/** Indice de classement de plusieurs projets en 3 requêtes (pas une par projet). */
export async function teamScores(projects: { id: string; created_at?: Date | string | null; memberCount?: number }[], now = new Date()): Promise<Map<string, TeamScore>> {
  const out = new Map<string, TeamScore>()
  if (!projects.length) return out
  const ids = projects.map((p) => p.id)
  const since = new Date(now.getTime() - RANK.WINDOW_DAYS * 86400000)

  const rows = await many<{ project_id: string; assignee_id: string | null; priority: number; est_hours: string | null; due: string | null; done: boolean; done_at: Date | null }>(
    `SELECT project_id, assignee_id, priority, est_hours, NULLIF(due,'') AS due, done, done_at
       FROM tasks WHERE project_id = ANY($1) AND (NOT done OR done_at >= $2)`, [ids, since])
  const reopens = await many<{ project_id: string; c: number }>(
    `SELECT project_id, count(*)::int AS c FROM task_events
      WHERE project_id = ANY($1) AND type='task_reopened' AND created_at >= $2 GROUP BY project_id`, [ids, since])
  const members = await many<{ project_id: string; c: number }>(
    `SELECT project_id, count(*)::int AS c FROM memberships WHERE project_id = ANY($1) GROUP BY project_id`, [ids])

  const byProject = new Map<string, RankTask[]>()
  for (const r of rows) {
    const t: RankTask = { assigneeId: r.assignee_id, priority: r.priority, estHours: r.est_hours == null ? null : Number(r.est_hours), due: r.due, done: r.done, doneAt: r.done_at }
    ;(byProject.get(r.project_id) || byProject.set(r.project_id, []).get(r.project_id)!).push(t)
  }
  const re = new Map(reopens.map((r) => [r.project_id, r.c]))
  const mc = new Map(members.map((r) => [r.project_id, r.c]))
  for (const p of projects) {
    out.set(p.id, computeTeamScore({ members: mc.get(p.id) ?? p.memberCount ?? 1, tasks: byProject.get(p.id) || [], reopens: re.get(p.id) ?? 0, createdAt: p.created_at }, now))
  }
  return out
}
