import { env } from '../config/env'
import * as UserModel from '../models/User.model'
import { mt, statusText } from '../lib/mail-i18n'
import { sendMail } from './mail.service'

/** Suivi par e-mail pour celui qui a attribué la tâche (son créateur) : il est prévenu quand quelqu'un d'autre
 *  la fait avancer — statut, terminée, commentaire, priorité, heures, transfert, fichier, modification. */
export type FollowWhat = 'status' | 'done' | 'comment' | 'priority' | 'hours' | 'transfer' | 'file' | 'edit'

export async function sendCreatorFollowMail({
  project, task, actor, what, vars = {}, skipIds = [],
}: {
  project: { name: string }
  task: Record<string, any>
  actor: { id: string; name: string }
  what: FollowWhat
  vars?: Record<string, string | number>
  /** Personnes déjà prévenues par un autre e-mail de la même action. */
  skipIds?: (string | null | undefined)[]
}) {
  const creatorId = task.created_by as string | null | undefined
  const title = String(task.title)
  if (!creatorId || creatorId === actor.id || skipIds.includes(creatorId)) return
  const creator = await UserModel.findById(creatorId)
  if (!creator?.email) return
  const L = creator.lang
  if (what === 'status' && vars.statusKey) vars = { ...vars, status: statusText(L, String(vars.statusKey), String(vars.status)) }
  const rows: ([string, string] | null)[] = [
    [mt(L, 'r.project'), project.name],
    [mt(L, 'r.task'), title],
    [mt(L, 'tf.by'), actor.name],
    ...(Object.entries(vars).length && what === 'comment' ? [[mt(L, 'tf.comment.label'), String(vars.text)] as [string, string]] : []),
  ]
  await sendMail(creator.email, mt(L, 'tFollow.s', { title: title }), {
    intro: mt(L, 'tFollow.i', { actor: actor.name, what: mt(L, 'tf.' + what, vars), title: title, project: project.name }),
    rows,
    lang: L, ctaText: mt(L, 'cta'),
    ctaUrl: env.webUrl,
  }, { key: 'tFollow', userId: creator.id, prefs: creator.email_notifs })
}
