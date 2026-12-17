import http from 'http'
import type { Express } from 'express'
import jwt from 'jsonwebtoken'
import { WebSocketServer, type WebSocket } from 'ws'
import { q, many } from '../db/pool'
import { env } from '../config/env'
import * as UserModel from '../models/User.model'
import * as UserView from '../views/User.view'
import { uid } from '../lib/utils'
import * as ProjectModel from '../models/Project.model'
import { logger } from '../logger'

type WsClient = WebSocket & { userId?: string; isAlive?: boolean }

const wsClients = new Map<string, Set<WsClient>>()

export function disconnectUser(userId: string) {
  const set = wsClients.get(userId)
  if (!set) return
  for (const ws of set) {
    try { ws.close() } catch { /* noop */ }
  }
  wsClients.delete(userId)
}

export function wsSend(userId: string, payload: unknown) {
  const set = wsClients.get(userId)
  if (!set) return
  const data = JSON.stringify(payload)
  for (const ws of set) {
    try {
      if (ws.readyState === 1) ws.send(data)
    } catch { /* noop */ }
  }
}

const notifyUser = (userId: string, payload: unknown) => wsSend(userId, payload)

export async function notifyProject(projectId: string, payload: unknown) {
  try {
    for (const m of await ProjectModel.findMembers(projectId)) wsSend(m.user_id, payload)
  } catch (e) {
    logger.error({ err: e }, 'ws project')
  }
}

export const bump = (projectId: string) => notifyProject(projectId, { type: 'project', projectId })

export async function logActivity(projectId: string, userId: string, type: string, detail?: string) {
  await q('INSERT INTO activity (id,project_id,user_id,type,detail) VALUES ($1,$2,$3,$4,$5)',
    [uid(), projectId, userId, type, detail || ''])
  bump(projectId)
}

export async function recordTaskEvent(
  taskId: string,
  projectId: string,
  actorId: string | null,
  type: string,
  payload: Record<string, unknown> = {},
) {
  await q('INSERT INTO task_events (id,task_id,project_id,actor_id,type,payload) VALUES ($1,$2,$3,$4,$5,$6)',
    [uid(), taskId, projectId, actorId || null, type, JSON.stringify(payload || {})])
}

/** Contexte d'une notification : auteur, projet, libellé visé et élément lié (commentaire, fichier). */
export type NotifyContext = { actorId?: string; projectId?: string; target?: string; refId?: string }

export async function notify(userId: string, type: string, title: string, detail?: string, ctx: NotifyContext = {}) {
  await q('INSERT INTO notifications (id,user_id,type,title,detail,actor_id,project_id,target,ref_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [uid(), userId, type, title, detail || '', ctx.actorId || null, ctx.projectId || null, ctx.target || null, ctx.refId || null])
  notifyUser(userId, { type: 'notif' })
}

export async function listForUser(userId: string) {
  /* Commentaire, fichier et projet ne sont joints que si le destinataire est toujours
     membre : quitter un projet ferme aussi l'accès à son contenu. */
  const rows = await many(
    `SELECT n.id, n.type, n.title, n.detail, n.read, n.created_at, n.target,
      a.name AS actor_name, a.avatar_url AS actor_avatar,
      p.id AS project_id, p.name AS project_name,
      c.body AS comment, f.id AS file_id, f.name AS file_name, f.size AS file_size
    FROM notifications n
    LEFT JOIN users a ON a.id=n.actor_id
    LEFT JOIN memberships m ON m.project_id=n.project_id AND m.user_id=n.user_id
    LEFT JOIN projects p ON p.id=m.project_id
    LEFT JOIN task_comments c ON n.type='task_comment' AND c.id=n.ref_id AND c.project_id=m.project_id AND c.deleted_at IS NULL
    LEFT JOIN task_attachments f ON n.type='task_attachment' AND f.id=n.ref_id AND f.project_id=m.project_id
    WHERE n.user_id=$1 ORDER BY n.created_at DESC LIMIT 50`, [userId])
  const items = rows.map((n) => ({
    id: n.id, type: n.type, title: n.title, detail: n.detail, read: n.read, at: n.created_at,
    actor: n.actor_name ? { name: n.actor_name, avatarUrl: n.actor_avatar || null } : null,
    target: n.target || null,
    projectId: n.project_id || null,
    projectName: n.project_name || null,
    comment: n.comment || null,
    file: n.file_id ? { id: n.file_id, name: n.file_name, size: Number(n.file_size) } : null,
  }))
  return { notifications: items, unread: items.filter((n) => !n.read).length }
}

export async function markRead(userId: string, ids?: string[]) {
  if (Array.isArray(ids) && ids.length)
    await q('UPDATE notifications SET read=true WHERE user_id=$1 AND id = ANY($2)', [userId, ids])
  else
    await q('UPDATE notifications SET read=true WHERE user_id=$1', [userId])
}

export async function removeNotification(userId: string, id: string) {
  await q('DELETE FROM notifications WHERE user_id=$1 AND id=$2', [userId, id])
}

export function createServer(app: Express) {
  const server = http.createServer(app)
  const wss = new WebSocketServer({ server, path: '/ws' })

  wss.on('connection', (ws: WsClient, req) => {
    void (async () => {
      try {
        const url = new URL(req.url || '', 'http://localhost')
        const token = url.searchParams.get('token')
        const payload = jwt.verify(token || '', env.JWT_SECRET) as { sub: string; sv?: number }
        const user = await UserModel.findById(payload.sub)
        if (!user || !UserView.sessionMatches(user, payload)) {
          ws.close()
          return
        }
        const userId = payload.sub
        ws.userId = userId
        ws.isAlive = true
        if (!wsClients.has(userId)) wsClients.set(userId, new Set())
        wsClients.get(userId)!.add(ws)
        ws.on('pong', () => { ws.isAlive = true })
        ws.on('close', () => {
          const s = wsClients.get(userId)
          if (s) {
            s.delete(ws)
            if (!s.size) wsClients.delete(userId)
          }
        })
        ws.on('error', () => {})
        try { ws.send(JSON.stringify({ type: 'hello' })) } catch { /* noop */ }
      } catch {
        try { ws.close() } catch { /* noop */ }
      }
    })()
  })

  setInterval(() => {
    wss.clients.forEach((ws) => {
      const client = ws as WsClient
      if (client.isAlive === false) return client.terminate()
      client.isAlive = false
      try { client.ping() } catch { /* noop */ }
    })
  }, 30000)

  return { server, wss }
}
