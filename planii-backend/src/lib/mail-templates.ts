/** Catalogue des modèles d'e-mails éditables depuis l'espace admin.
 *  Chaque modèle regroupe les clés de mail-i18n qu'il utilise ; « common » reprend les textes partagés. */
export type MailTemplateDef = { id: string; keys: string[] }

const ROW_KEYS = ['r.project', 'r.task', 'r.assignee', 'r.assignedBy', 'r.transferredBy', 'r.status', 'r.due', 'r.priority', 'r.type', 'r.origin', 'r.meeting', 'r.title', 'r.slot', 'r.desc', 'r.organizer', 'r.email']

export const MAIL_TEMPLATES: MailTemplateDef[] = [
  { id: 'tAssign', keys: ['tAssign.s', 'tAssign.i'] },
  { id: 'tAssignMgr', keys: ['tAssignMgr.s', 'tAssignMgr.i'] },
  { id: 'tNew', keys: ['tNew.s', 'tNew.i'] },
  { id: 'tStatus', keys: ['tStatus.s', 'tStatus.i'] },
  { id: 'tFollow', keys: ['tFollow.s', 'tFollow.i', 'tf.by', 'tf.comment.label', 'tf.status', 'tf.done', 'tf.comment', 'tf.priority', 'tf.hours', 'tf.transfer', 'tf.file', 'tf.edit'] },
  { id: 'tTransferReceived', keys: ['tTransferReceived.s', 'tTransferReceived.i'] },
  { id: 'tTransferConfirmed', keys: ['tTransferConfirmed.s', 'tTransferConfirmed.i'] },
  { id: 'remind', keys: ['remind.s', 'remind.i'] },
  { id: 'late', keys: ['late.s', 'late.i'] },
  { id: 'lateMgr', keys: ['lateMgr.s', 'lateMgr.i'] },
  { id: 'relance', keys: ['relance.s', 'relance.i'] },
  { id: 'apptNew', keys: ['apptNew.s', 'apptNew.i'] },
  { id: 'apptUpd', keys: ['apptUpd.s', 'apptUpd.i'] },
  { id: 'apptDel', keys: ['apptDel.s', 'apptDel.i'] },
  { id: 'invNew', keys: ['invNew.s', 'invNew.i', 'invNewAdmin.i'] },
  { id: 'welcome', keys: ['welcome.s', 'welcome.i'] },
  { id: 'joined', keys: ['joined.s', 'joined.i'] },
  { id: 'pwReset', keys: ['pwReset.s', 'pwReset.i', 'pwReset.cta', 'pwReset.footer'] },
  { id: 'pwChanged', keys: ['pwChanged.s', 'pwChanged.i', 'pwChanged.footer'] },
  { id: 'pwResetSocial', keys: ['pwResetSocial.s', 'pwResetSocial.i'] },
  { id: 'common', keys: ['cta', 'footer', ...ROW_KEYS, 'role.owner', 'role.member', 'role.client', 'role.provider', 'st.todo', 'st.in_progress', 'st.review', 'st.transferred', 'st.done'] },
]

export const MAIL_TEMPLATE_KEYS: string[] = MAIL_TEMPLATES.flatMap((t) => t.keys)

/** Valeurs d'exemple pour l'aperçu et le mail de test (neutres : aucune langue). */
export const SAMPLE_VARS: Record<string, string | number> = {
  actor: 'Alex Martin', assignee: 'Sam Taylor', title: 'Website redesign', project: 'Planii Demo',
  email: 'alex@example.com', n: 1, to: 'Sam Taylor', name: 'brief.pdf', text: 'Looks good!',
}
