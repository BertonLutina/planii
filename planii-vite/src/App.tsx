import { useEffect, useState } from 'react'
import { api, apiUpload, getTok, mediaUrl, setTok } from '@/lib/api'
import { Toaster, Avatar, health, toast, toastErr, Modal } from '@/lib/ui'
import type { EmailNotifKey, ProjectLabel, User } from '@/lib/types'
import { DEFAULT_EMAIL_NOTIFS, emailNotifsOf } from '@/lib/types'
import { taskTypesOf, roleLibraryOf, typeTone } from '@/lib/tasktype'
import { MicInput } from './components/Mic'
import { Ic } from './components/Icon'
import { Auth } from './components/Auth'
import { Landing } from './components/Landing'
import { ProjectsList, JoinModal } from './components/Projects'
import { ProjectDetail } from './components/ProjectDetail'
import { CalendarView } from './components/Calendar'
import { Home } from './components/Home'
import { Leaderboard } from './components/Leaderboard'
import { NotifBell } from './components/Notifications'
import { CommandPalette, CMD_LABEL } from './components/CommandPalette'
import { QuickTask } from './components/QuickTask'
import { QuickAppointment } from './components/QuickAppointment'
import { HelpButton } from './components/Guide'
import { useI18n, LangPicker, trTerm, t as tt } from '@/lib/i18n'
import { Admin } from './components/Admin'
import { StyleGuide } from './components/StyleGuide'
import { Privacy } from './components/Privacy'
import { ReleaseNotes } from './components/ReleaseNotes'
import { APP_VERSION } from './lib/releases'
import { AiAssistantsEntry, AiAssistantsPage, OAuthConsent, isOAuthConsentRoute } from './components/AiAssistants'
import { applyTheme, effectiveTheme, getTheme, type Theme } from '@/lib/theme'
import { useProjectSummaries } from '@/lib/useProjects'
import { connectRealtime, disconnectRealtime } from '@/lib/realtime'

function ThemeControl() {
  const { t: tr } = useI18n()
  const [t, setT] = useState<Theme>(getTheme())
  const opts: [Theme, string, string, string?][] = [
    ['light', 'sun', tr('theme.light')],
    ['dark', 'moon', tr('theme.dark')],
    ['auto', 'monitor', tr('theme.auto'), tr('theme.autoHint')],
  ]
  return (
    <>
      <div className="section-h">{tr('theme.title')}</div>
      <div className="theme-seg">
        {opts.map(([v, icon, label, title]) => (
          <button key={v} className={t === v ? 'on' : ''} title={title} onClick={() => { setT(v); applyTheme(v) }}>
            <span className="ti"><Ic name={icon} s={18} /></span>{label}
          </button>
        ))}
      </div>
    </>
  )
}

function ThemeToggleButton() {
  const [t, setT] = useState<Theme>(getTheme())
  const dark = effectiveTheme(t) === 'dark'
  const next: Theme = dark ? 'light' : 'dark'
  return (
    <button className="theme-icon-btn" aria-label="Thème" title="Thème" onClick={() => { setT(next); applyTheme(next) }}>
      {dark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  )
}

type ListEditorProps = {
  me: User; onUpdate: (u: User) => void; title: string; desc: string
  field: 'taskTypes' | 'roleLibrary'; get: (u: User) => string[]
  placeholder: string; maxLen: number; emptyNote: string
}

function ListEditModal({ me, onUpdate, title, field, get, placeholder, maxLen, emptyNote, onClose }: ListEditorProps & { onClose: () => void }) {
  const [list, setList] = useState<string[]>(get(me))
  const [nv, setNv] = useState('')
  const [saving, setSaving] = useState(false)

  function add() {
    const v = nv.trim()
    if (!v) return
    if (list.some((t) => t.toLowerCase() === v.toLowerCase())) { toastErr(tt('msg.dup')); return }
    if (list.length >= 40) { toastErr(tt('msg.tooLong')); return }
    setList([...list, v]); setNv('')
  }
  const remove = (t: string) => setList(list.filter((x) => x !== t))

  async function save() {
    setSaving(true)
    try {
      const r = await api<{ user: User }>('PATCH', '/me', { [field]: list })
      onUpdate(r.user); toast(tt('msg.saved')); onClose()
    } catch (e: any) { toastErr(e.message) } finally { setSaving(false) }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="chips">
        {list.map((t) => (
          <span key={t} className={'chip ' + typeTone(t)}>
            {trTerm(t)}
            <button className="chip-x" onClick={() => remove(t)} aria-label={tt('action.remove') + ' ' + t}>×</button>
          </span>
        ))}
        {list.length === 0 && <span className="sub">{emptyNote}</span>}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <MicInput style={{ flex: 1 }} value={nv} maxLength={maxLen} placeholder={placeholder} onChange={setNv} onKeyDown={(e) => { if (e.key === 'Enter') add() }} />
        <button className="btn sm" onClick={add}>{tt('action.add')}</button>
      </div>
      <div className="sheet-actions">
        <button className="btn primary" disabled={saving} onClick={save}>{saving ? tt('action.saving') : tt('action.save')}</button>
        <button className="btn ghost" onClick={onClose}>{tt('action.cancel')}</button>
      </div>
    </Modal>
  )
}

function ListEditor(props: ListEditorProps) {
  const [editing, setEditing] = useState(false)
  const saved = props.get(props.me)
  return (
    <>
      <div className="section-h">{props.title}</div>
      <div className="card info-card">
        <button className="info-edit" onClick={() => setEditing(true)} aria-label={tt('action.edit') + ' ' + props.title}><Ic name="edit" s={15} /> {tt('action.edit')}</button>
        <p className="sub" style={{ marginTop: 0, paddingRight: 96 }}>{props.desc}</p>
        <div className="chips">
          {saved.map((t) => <span key={t} className={'chip ' + typeTone(t)}>{trTerm(t)}</span>)}
          {saved.length === 0 && <span className="sub">{props.emptyNote}</span>}
        </div>
      </div>
      {editing && <ListEditModal {...props} onClose={() => setEditing(false)} />}
    </>
  )
}

const LABEL_COLORS = ['#f59e0b', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6', '#64748b']

function ProjectLabelEditor() {
  const [labels, setLabels] = useState<ProjectLabel[]>([])
  const [palette, setPalette] = useState<string[]>(LABEL_COLORS)
  const [name, setName] = useState('')
  const [color, setColor] = useState(LABEL_COLORS[0])
  const [busy, setBusy] = useState(false)

  const load = () => api<{ labels: ProjectLabel[]; colors?: string[] }>('GET', '/project-labels')
    .then((r) => {
      setLabels(r.labels)
      const colors = r.colors && r.colors.length ? r.colors : LABEL_COLORS
      setPalette(colors)
      if (!colors.some((c) => c.toLowerCase() === color.toLowerCase())) setColor(colors[0] || LABEL_COLORS[0])
    })
    .catch((e: any) => toastErr(e.message))
  useEffect(() => { load() }, [])

  async function addPaletteColor(next: string) {
    setColor(next)
    if (palette.some((c) => c.toLowerCase() === next.toLowerCase())) return
    try {
      const r = await api<{ colors: string[] }>('PATCH', '/project-label-colors', { color: next })
      setPalette(r.colors)
    } catch (e: any) { toastErr(e.message) }
  }

  async function removePaletteColor(c: string) {
    try {
      const r = await api<{ colors: string[] }>('DELETE', '/project-label-colors/' + encodeURIComponent(c.replace('#', '')))
      setPalette(r.colors)
      if (color.toLowerCase() === c.toLowerCase()) setColor(r.colors[0] || LABEL_COLORS[0])
    } catch (e: any) { toastErr(e.message) }
  }

  async function add() {
    const label = name.trim()
    if (!label) return
    setBusy(true)
    try {
      await api('POST', '/project-labels', { label, color })
      setName('')
      setColor(palette[(labels.length + 1) % palette.length] || LABEL_COLORS[0])
      await load()
      toast(tt('msg.labelAdded'))
    } catch (e: any) { toastErr(e.message) } finally { setBusy(false) }
  }

  async function remove(id: string) {
    try {
      await api('DELETE', '/project-labels/' + id)
      await load()
      toast(tt('msg.labelRemoved'))
    } catch (e: any) { toastErr(e.message) }
  }

  const [editing, setEditing] = useState(false)
  return (
    <>
      <div className="section-h">{tt('profile.labels')}</div>
      <div className="card info-card">
        <button className="info-edit" onClick={() => setEditing(true)} aria-label={tt('action.edit')}><Ic name="edit" s={15} /> {tt('action.edit')}</button>
        <p className="sub" style={{ marginTop: 0, paddingRight: 96 }}>{tt('profile.labelsDesc')}</p>
        <div className="label-chip-list">
          {labels.map((l) => (
            <span key={l.id} className="label-chip" style={{ borderColor: l.color, color: l.color }}>
              <i style={{ background: l.color }} />{trTerm(l.label)}
            </span>
          ))}
          {labels.length === 0 && <span className="sub">{tt('profile.labelsEmpty')}</span>}
        </div>
      </div>
      {editing && (
        <Modal title={tt('profile.labels')} onClose={() => setEditing(false)}>
          <p className="sub" style={{ marginTop: 0 }}>{tt('profile.labelsDesc')}</p>
          <div className="label-chip-list">
            {labels.map((l) => (
              <span key={l.id} className="label-chip" style={{ borderColor: l.color, color: l.color }}>
                <i style={{ background: l.color }} />{trTerm(l.label)}
                {!l.fixed && <button className="chip-x" onClick={() => remove(l.id)} aria-label={tt('action.remove') + ' ' + l.label}>×</button>}
              </span>
            ))}
          </div>
          <div className="label-add-row">
            <MicInput value={name} maxLength={28} placeholder={tt('profile.newLabel')} onChange={setName} onKeyDown={(e) => { if (e.key === 'Enter') add() }} />
            <div className="label-color-pick" aria-label="Couleur du libellé">
              {palette.map((c) => {
                const custom = !LABEL_COLORS.some((d) => d.toLowerCase() === c.toLowerCase())
                return (
                  <span key={c} className="label-color-wrap">
                    <button className={color === c ? 'on' : ''} style={{ background: c }} onClick={() => setColor(c)} aria-label={'Couleur ' + c} />
                    {custom && <button className="label-color-x" onClick={() => removePaletteColor(c)} aria-label={'Supprimer la couleur ' + c}>×</button>}
                  </span>
                )
              })}
              <label className="label-color-custom" title="Choisir une couleur">
                <input type="color" value={color} onChange={(e) => addPaletteColor(e.target.value)} />
                <span>＋</span>
              </label>
            </div>
            <button className="btn sm" disabled={busy} onClick={add}>{tt('action.add')}</button>
          </div>
          <div className="sheet-actions">
            <button className="btn primary" onClick={() => setEditing(false)}>{tt('action.done')}</button>
          </div>
        </Modal>
      )}
    </>
  )
}

/** Clés réservées aux admin / super-admin (mails qui ne les concernent qu’eux). */
const ADMIN_ONLY_EMAIL_NOTIFS = new Set<EmailNotifKey>(['invNewAdmin'])

const EMAIL_NOTIF_SECTIONS: { titleKey: string; keys: EmailNotifKey[] }[] = [
  { titleKey: 'profile.emailNotifsTasks', keys: ['tAssign', 'tAssignMgr', 'tNew', 'tFollow', 'remind', 'late', 'lateMgr', 'relance'] },
  { titleKey: 'profile.emailNotifsAppts', keys: ['apptNew', 'apptUpd'] },
  { titleKey: 'profile.emailNotifsInvites', keys: ['invNew', 'invNewAdmin', 'welcome', 'joined'] },
]

function EmailNotifsModal({ me, onClose, onUpdate }: { me: User; onClose: () => void; onUpdate: (u: User) => void }) {
  const { t: tr } = useI18n()
  const [busy, setBusy] = useState<EmailNotifKey | null>(null)
  const prefs = emailNotifsOf(me.emailNotifs)
  const isAdmin = !!(me.admin || me.superAdmin)

  // Premier passage : persiste toutes les notifs à ON si rien n’était encore enregistré
  useEffect(() => {
    const stored = me.emailNotifs
    const hasAny = !!stored && Object.keys(stored).length > 0
    if (hasAny) return
    let cancelled = false
    ;(async () => {
      try {
        const r = await api<{ user: User }>('PATCH', '/me', { emailNotifs: DEFAULT_EMAIL_NOTIFS })
        if (!cancelled) onUpdate(r.user)
      } catch { /* ignore — l’UI affiche déjà tout à ON */ }
    })()
    return () => { cancelled = true }
  }, [me.emailNotifs, onUpdate])

  async function toggle(key: EmailNotifKey) {
    if (busy) return
    if (ADMIN_ONLY_EMAIL_NOTIFS.has(key) && !isAdmin) return
    const next = !prefs[key]
    setBusy(key)
    try {
      const r = await api<{ user: User }>('PATCH', '/me', { emailNotifs: { [key]: next } })
      onUpdate(r.user)
    } catch (e: any) { toastErr(e.message) }
    finally { setBusy(null) }
  }

  return (
    <Modal title={tr('profile.emailNotifs')} onClose={onClose}>
      <p className="sub" style={{ marginTop: 0 }}>{tr('profile.emailNotifsDesc')}</p>
      {EMAIL_NOTIF_SECTIONS.map((sec) => {
        const keys = sec.keys.filter((key) => !ADMIN_ONLY_EMAIL_NOTIFS.has(key) || isAdmin)
        if (!keys.length) return null
        return (
          <div key={sec.titleKey} className="email-notif-section">
            <div className="section-h">{tr(sec.titleKey)}</div>
            <div className="email-notif-list">
              {keys.map((key) => {
                const on = prefs[key]
                return (
                  <div key={key} className="email-notif-row">
                    <span className="email-notif-label">{tr('profile.mail.' + key)}</span>
                    <button
                      type="button"
                      className={'mail-switch' + (on ? ' on' : '')}
                      role="switch"
                      aria-checked={on}
                      aria-label={tr('profile.mail.' + key)}
                      disabled={busy === key}
                      onClick={() => toggle(key)}
                    >
                      <span className="mail-switch-knob" />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </Modal>
  )
}

function EditInfoModal({ me, onClose, onUpdate }: { me: User; onClose: () => void; onUpdate: (u: User) => void }) {
  const { t: tr } = useI18n()
  const [first, setFirst] = useState(me.firstName || '')
  const [last, setLast] = useState(me.lastName || '')
  const [job, setJob] = useState(me.job || '')
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!first.trim() && !last.trim()) { toastErr('Indique au moins un prénom ou un nom'); return }
    setSaving(true)
    try {
      const r = await api<{ user: User }>('PATCH', '/me', { firstName: first.trim(), lastName: last.trim(), job: job.trim() })
      onUpdate(r.user)
      toast('Profil mis à jour ✓')
      onClose()
    } catch (e: any) { toastErr(e.message) } finally { setSaving(false) }
  }

  return (
    <Modal title={tr('profile.editInfo')} onClose={onClose}>
      <div className="field"><label>{tr('profile.firstName')}</label>
        <MicInput value={first} onChange={setFirst} placeholder={tr('profile.phFirst')} maxLength={60} autoFocus /></div>
      <div className="field"><label>{tr('profile.lastName')}</label>
        <MicInput value={last} onChange={setLast} placeholder={tr('profile.phLast')} maxLength={60} /></div>
      <div className="field"><label>{tr('profile.job')}</label>
        <MicInput value={job} onChange={setJob} placeholder={tr('profile.phJob')} maxLength={60} /></div>
      <div className="sheet-actions">
        <button className="btn primary" disabled={saving} onClick={save}>{saving ? tr('action.saving') : tr('action.save')}</button>
        <button className="btn ghost" onClick={onClose}>{tr('action.cancel')}</button>
      </div>
    </Modal>
  )
}

function Profile({ me, onLogout, onUpdate, onAdmin, onOpenMcp, onOpenNotes }: { me: User; onLogout: () => void; onUpdate: (u: User) => void; onAdmin: () => void; onOpenMcp: () => void; onOpenNotes: () => void }) {
  const { t: tr } = useI18n()
  const [editInfo, setEditInfo] = useState(false)
  const [emailNotifsOpen, setEmailNotifsOpen] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)

  async function onPickAvatar(file: File | null) {
    if (!file || photoBusy) return
    setPhotoBusy(true)
    try {
      const r = await apiUpload<{ user: User }>('/me/avatar', file)
      onUpdate(r.user)
      toast(tr('profile.photoOk'))
    } catch (e: any) { toastErr(e.message) }
    finally { setPhotoBusy(false) }
  }

  async function onRemoveAvatar() {
    if (photoBusy || !me.avatarUrl) return
    setPhotoBusy(true)
    try {
      const r = await api<{ user: User }>('DELETE', '/me/avatar')
      onUpdate(r.user)
      toast(tr('profile.photoRemoved'))
    } catch (e: any) { toastErr(e.message) }
    finally { setPhotoBusy(false) }
  }

  return (
    <div className="settings-page profile-page">
      <div className="card profile-hero">
        <div className="who" style={{ gap: 12 }}>
          <label className="avatar-upload" title={tr('profile.changePhoto')}>
            <Avatar name={me.name} size={64} src={mediaUrl(me.avatarUrl)} />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              disabled={photoBusy}
              onChange={(e) => { onPickAvatar(e.target.files?.[0] || null); e.target.value = '' }}
            />
          </label>
          <div>
            <p className="title-lg" style={{ fontSize: 16 }}>{me.name}</p>
            <p className="sub">{me.email}{me.job ? ' · ' + me.job : ''}</p>
            <div className="sheet-actions" style={{ marginTop: 8 }}>
              <label className="btn sm ghost" style={{ cursor: photoBusy ? 'wait' : 'pointer' }}>
                {photoBusy ? tr('common.loading') : tr('profile.changePhoto')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={photoBusy}
                  onChange={(e) => { onPickAvatar(e.target.files?.[0] || null); e.target.value = '' }}
                />
              </label>
              {me.avatarUrl && (
                <button type="button" className="btn sm ghost" disabled={photoBusy} onClick={onRemoveAvatar}>
                  {tr('profile.removePhoto')}
                </button>
              )}
            </div>
          </div>
        </div>
        <button className="btn ghost sm profile-logout" onClick={onLogout}><Ic name="logout" s={15} /> {tr('profile.logout')}</button>
      </div>

      <div className="profile-grid">
        <div className="profile-col">
          <div className="section-h">{tr('profile.info')}</div>
          <div className="card info-card">
            <button className="info-edit" onClick={() => setEditInfo(true)} aria-label={tr('profile.editInfo')}>
              <Ic name="edit" s={15} /> {tr('action.edit')}
            </button>
            <div className="info-rows">
              <div className="info-row"><span className="info-k">{tr('profile.firstName')}</span><span className="info-v">{me.firstName || '—'}</span></div>
              <div className="info-row"><span className="info-k">{tr('profile.lastName')}</span><span className="info-v">{me.lastName || '—'}</span></div>
              <div className="info-row"><span className="info-k">{tr('profile.job')}</span><span className="info-v">{me.job || '—'}</span></div>
              <div className="info-row"><span className="info-k">{tr('profile.email')}</span><span className="info-v">{me.email}</span></div>
            </div>
          </div>
          {editInfo && <EditInfoModal me={me} onClose={() => setEditInfo(false)} onUpdate={onUpdate} />}
          {emailNotifsOpen && <EmailNotifsModal me={me} onClose={() => setEmailNotifsOpen(false)} onUpdate={onUpdate} />}

          <div className="section-h" style={{ marginTop: 18 }}>{tr('profile.emailNotifs')}</div>
          <button type="button" className="btn ghost block" onClick={() => setEmailNotifsOpen(true)}>
            <Ic name="mail" s={16} /> {tr('profile.emailNotifs')}
          </button>

          <AiAssistantsEntry onOpen={onOpenMcp} />

          <ListEditor me={me} onUpdate={onUpdate}
            title={tr('profile.roles')} field="roleLibrary" get={roleLibraryOf}
            desc={tr('profile.rolesDesc')}
            placeholder={tr('profile.newRole')} maxLen={40}
            emptyNote={tr('profile.rolesEmpty')} />
        </div>

        <div className="profile-col">
          <ProjectLabelEditor />

          <ListEditor me={me} onUpdate={onUpdate}
            title={tr('profile.taskTypes')} field="taskTypes" get={taskTypesOf}
            desc={tr('profile.typesDesc')}
            placeholder={tr('profile.newType')} maxLen={30}
            emptyNote={tr('profile.typesEmpty')} />

          <div className="profile-actions">
            {me.admin && (
              <button className="btn primary block" style={{ marginTop: 4 }} onClick={onAdmin}><Ic name="shield" s={16} /> {tr('profile.adminSpace')}</button>
            )}
            <ThemeControl />
            <div className="section-h" style={{ marginTop: 18 }}>{tr('lang.title')}</div>
            <LangPicker />
            <button type="button" className="btn ghost block" style={{ marginTop: 18 }} onClick={onOpenNotes}>
              <Ic name="file-text" s={16} /> {tr('nav.notes')} · v{APP_VERSION}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type TabKey = 'accueil' | 'projets' | 'calendrier' | 'classement' | 'profil' | 'mcp' | 'notes' | 'admin'
const I = {
  accueil: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>,
  projets: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /></svg>,
  calendrier: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M8 2v4M16 2v4" /></svg>,
  classement: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M8 21h8M12 17v4M6 4h12v5a6 6 0 0 1-12 0zM6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3" /></svg>,
  profil: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>,
  mcp: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3v4M15 3v4M7 7h10v4a5 5 0 0 1-10 0zM12 16v5" /></svg>,
  notes: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h8l4 4v14H7z" /><path d="M15 3v4h4M10 12h6M10 16h6" /></svg>,
}
const NAV: [TabKey, string][] = [['accueil', 'Accueil'], ['projets', 'Projets'], ['calendrier', 'Agenda'], ['classement', 'Classement'], ['profil', 'Profil']]
/** Barre latérale : la barre du bas du téléphone reste à 5 entrées ; « Connecteur MCP » s'y atteint depuis le Profil. */
const SIDE_NAV: [TabKey, string][] = [...NAV, ['mcp', 'MCP'], ['notes', 'Release Notes']]
const ADMIN_ICON = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="M9.5 12l1.8 1.8L15 10" /></svg>

function Shell({ me, onLogout, onUpdate }: { me: User; onLogout: () => void; onUpdate: (u: User) => void }) {
  const [tab, setTab] = useState<TabKey>('accueil')
  const [openId, setOpenId] = useState<string | null>(null)
  const [joinOpen, setJoinOpen] = useState<boolean | string>(false)
  const [newSignal, setNewSignal] = useState(0)
  const [cmd, setCmd] = useState(false)
  const [quick, setQuick] = useState(false)
  const [quickAppt, setQuickAppt] = useState(false)
  const [agendaPick, setAgendaPick] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [homeView, setHomeView] = useState<'list' | 'board' | 'agenda'>('list')
  const { projects } = useProjectSummaries()
  const newProject = () => { setTab('projets'); setNewSignal((s) => s + 1) }

  useEffect(() => {
    const u = new URL(location.href)
    let tok = u.searchParams.get('invite')
    const m = u.pathname.match(/\/invite\/([^/]+)/); if (m) tok = m[1]
    if (tok) setJoinOpen(tok)
  }, [])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmd((o) => !o) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const { t: tr } = useI18n()

  if (openId) return <ProjectDetail id={openId} me={me} onBack={() => setOpenId(null)} />
  const TITLES: Record<TabKey, string> = { accueil: tr('title.home'), projets: tr('title.projects'), calendrier: tr('title.agenda'), classement: tr('title.leaderboard'), profil: tr('title.profile'), mcp: tr('title.mcp'), notes: tr('title.notes'), admin: tr('title.admin') }
  const MOBILE_TITLES: Record<TabKey, string> = { accueil: tr('nav.home'), projets: tr('nav.projects'), calendrier: tr('nav.agenda'), classement: tr('nav.leaderboard'), profil: tr('nav.profile'), mcp: tr('nav.mcp'), notes: tr('nav.notes'), admin: tr('nav.admin') }
  const NAVL: Record<TabKey, string> = MOBILE_TITLES
  const title = TITLES[tab]
  const HV: [typeof homeView, string, string][] = [['list', 'list', tr('view.list')], ['board', 'board', tr('view.board')], ['agenda', 'calendar-days', tr('view.agenda')]]

  return (
    <div className="shell">
      <aside className="sidebar">
        <button type="button" className="side-user" onClick={() => setTab('profil')} title={tr('nav.profile')}>
          <Avatar name={me.name} size={52} src={mediaUrl(me.avatarUrl)} />
          <span className="side-user-name">{me.name}</span>
        </button>
        <button className="side-search" onClick={() => setCmd(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4-4" /></svg>
          <span>{tr('action.search')}</span><span className="kbd">{CMD_LABEL}</span>
        </button>
        <nav className="side-nav">
          {me.admin && (
            <button className={tab === 'admin' ? 'on' : ''} onClick={() => setTab('admin')}>{ADMIN_ICON}<span>{NAVL.admin}</span></button>
          )}
          {SIDE_NAV.map(([k]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{I[k]}<span>{NAVL[k]}</span></button>
          ))}
        </nav>
        <div className="side-label">{tr('nav.projects').toUpperCase()}</div>
        <div className="side-projects">
          {(projects || []).filter((p) => p.status !== 'done').slice(0, 5).map((p, index) => {
            const h = health(p.taskCount, p.doneCount, p.status)
            const img = mediaUrl(p.imageUrl)
            return (
              <button key={p.id} className="side-project" onClick={() => setOpenId(p.id)} title={`${h.done}/${h.total} tâches`}>
                {img
                  ? <span className="side-dot side-dot-img"><img src={img} alt="" /></span>
                  : <span className={'side-dot d' + (index % 5)} />}
                <span>{p.name}</span>
              </button>
            )
          })}
        </div>
        <div className="side-foot">
          <div className="side-brand"><span className="logo"><b /></span><span>Planii</span></div>
          <ThemeToggleButton />
        </div>
        <button type="button" className="side-version" onClick={() => setTab('notes')} title={tr('rn.open')}>v{APP_VERSION}</button>
      </aside>

      <main className="shell-main">
        <header className="appbar">
          <div className="appbar-title"><span className="desktop-title">{title}</span><span className="mobile-title">{MOBILE_TITLES[tab]}</span></div>
          <div className="appbar-right">
            {tab === 'accueil' && (
              <div className="appbar-views">
                {HV.map(([v, icon, l]) => <button key={v} className={homeView === v ? 'on' : ''} onClick={() => setHomeView(v)}><Ic name={icon} s={15} />{l}</button>)}
              </div>
            )}
            {(tab === 'accueil' || tab === 'projets') && (
              <button className="newbtn" onClick={newProject}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>{tr('action.new')}
              </button>
            )}
            <HelpButton tab={tab} />
            <span className="mobile-pill"><ThemeToggleButton /><NotifBell onSettings={() => setTab('profil')} onOpenProject={(id) => setOpenId(id)} /></span>
            <Avatar name={me.name} src={mediaUrl(me.avatarUrl)} />
          </div>
        </header>
        <div className="wrap">
          {tab === 'accueil' && <Home me={me} onOpen={setOpenId} refreshKey={refresh} view={homeView} setView={setHomeView} />}
          {tab === 'projets' && <ProjectsList onOpen={setOpenId} onJoin={() => setJoinOpen(true)} openSignal={newSignal} onOpenSignalConsumed={() => setNewSignal(0)} />}
          {tab === 'calendrier' && <CalendarView onOpen={setOpenId} />}
          {tab === 'classement' && <Leaderboard onOpen={setOpenId} />}
          {tab === 'profil' && <Profile me={me} onLogout={onLogout} onUpdate={onUpdate} onAdmin={() => setTab('admin')} onOpenMcp={() => setTab('mcp')} onOpenNotes={() => setTab('notes')} />}
          {tab === 'mcp' && <AiAssistantsPage />}
          {tab === 'notes' && <ReleaseNotes />}
          {tab === 'admin' && me.admin && <Admin me={me} />}
        </div>
      </main>

      <nav className="bottomnav">
        {NAV.map(([k]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><span className="bic">{I[k]}</span>{NAVL[k]}</button>
        ))}
      </nav>
      <button
        className="fab"
        aria-label={tab === 'calendrier' ? 'Créer un rendez-vous ou une tâche' : 'Nouveau projet'}
        title={tab === 'calendrier' ? 'Créer un rendez-vous ou une tâche' : 'Nouveau projet'}
        onClick={() => { if (tab === 'calendrier') setAgendaPick(true); else newProject() }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </button>

      <CommandPalette open={cmd} onClose={() => setCmd(false)} setTab={setTab} openProject={setOpenId} newProject={newProject} />
      {quick && <QuickTask me={me} onClose={() => setQuick(false)} onCreated={() => { setQuick(false); setRefresh((k) => k + 1) }} />}
      {quickAppt && <QuickAppointment me={me} onClose={() => setQuickAppt(false)} onCreated={() => { setQuickAppt(false); setRefresh((k) => k + 1) }} />}
      {agendaPick && (
        <Modal title={tr('qa.pick')} onClose={() => setAgendaPick(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="btn block" style={{ justifyContent: 'flex-start', gap: 10, padding: '14px 16px' }} onClick={() => { setAgendaPick(false); setQuickAppt(true) }}>
              <Ic name="calendar" s={18} c="var(--accent)" /> {tr('qa.appt')}
            </button>
            <button className="btn block" style={{ justifyContent: 'flex-start', gap: 10, padding: '14px 16px' }} onClick={() => { setAgendaPick(false); setQuick(true) }}>
              <Ic name="check" s={18} c="var(--ok)" /> {tr('qa.task')}
            </button>
          </div>
        </Modal>
      )}

      {joinOpen && (
        <JoinModal
          token={typeof joinOpen === 'string' ? joinOpen : ''}
          onClose={() => setJoinOpen(false)}
          onJoined={(pid) => { setJoinOpen(false); setOpenId(pid) }}
        />
      )}
    </div>
  )
}

const isStyleGuideRoute = () => {
  const path = window.location.pathname.replace(/\/+$/, '')
  const hash = window.location.hash.replace(/^#\/?/, '')
  return path === '/style-guide' || path.endsWith('/style-guide') || hash === 'style-guide'
}

const isPrivacyRoute = () => {
  const path = window.location.pathname.replace(/\/+$/, '')
  const hash = window.location.hash.replace(/^#\/?/, '')
  const names = ['/confidentialite', '/confidentialité', '/privacy', '/privacy-policy']
  return names.some((n) => path === n || path.endsWith(n)) || hash === 'confidentialite' || hash === 'privacy'
}

function resetTokenFromLocation(): string {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('reset_token') || ''
    const path = window.location.pathname.replace(/\/+$/, '')
    const hash = window.location.hash.replace(/^#\/?/, '')
    const onReset = path === '/reset-password' || path.endsWith('/reset-password')
      || hash === 'reset-password' || hash.startsWith('reset-password')
    return fromQuery || (onReset ? (params.get('token') || '') : '')
  } catch {
    return ''
  }
}

const isResetRoute = () => {
  const path = window.location.pathname.replace(/\/+$/, '')
  const hash = window.location.hash.replace(/^#\/?/, '')
  return path === '/reset-password' || path.endsWith('/reset-password')
    || hash === 'reset-password' || hash.startsWith('reset-password')
    || !!resetTokenFromLocation()
}

/** Retire le jeton de la barre d'adresse (historique, journaux, capture d'écran, Referer) dès l'ouverture du lien :
 *  il reste uniquement en mémoire. On garde le chemin : un rechargement montre « lien à redemander ». */
function stripResetTokenFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search)
    if (!params.has('token') && !params.has('reset_token')) return
    params.delete('token')
    params.delete('reset_token')
    const q = params.toString()
    window.history.replaceState({}, '', window.location.pathname + (q ? '?' + q : '') + window.location.hash)
  } catch { /* ignore */ }
}

function leaveResetUrl() {
  try {
    const params = new URLSearchParams(window.location.search)
    params.delete('token')
    params.delete('reset_token')
    let path = window.location.pathname
    if (/\/reset-password\/?$/.test(path)) path = '/'
    const q = params.toString()
    window.history.replaceState({}, '', path + (q ? '?' + q : ''))
  } catch { /* ignore */ }
}

export default function App() {
  const styleGuide = isStyleGuideRoute()
  const privacy = isPrivacyRoute()
  const [resetToken] = useState(() => resetTokenFromLocation())
  const [inReset, setInReset] = useState(() => isResetRoute())
  useEffect(() => { if (resetToken) stripResetTokenFromUrl() }, [resetToken])
  const [me, setMe] = useState<User | null | undefined>(undefined)
  /** Visiteur non connecté : landing publique, puis connexion ou inscription. */
  const consent = isOAuthConsentRoute()
  const [gate, setGate] = useState<'landing' | 'login' | 'signup'>(consent ? 'login' : 'landing')
  useEffect(() => {
    if (styleGuide || privacy || inReset) {
      if (inReset) setMe(null)
      return
    }
    try {
      const params = new URLSearchParams(window.location.search)
      const oauth = params.get('oauth_token')
      if (oauth) {
        setTok(oauth)
        params.delete('oauth_token')
        params.delete('authError')
        const clean = params.toString()
        window.history.replaceState({}, '', window.location.pathname + (clean ? '?' + clean : '') + window.location.hash)
      } else if (params.get('authError')) {
        params.delete('authError')
        const clean = params.toString()
        window.history.replaceState({}, '', window.location.pathname + (clean ? '?' + clean : ''))
        toastErr('Connexion sociale échouée')
      }
    } catch { /* ignore */ }
    if (!getTok()) { setMe(null); return }
    api<{ user: User }>('GET', '/me').then((r) => { setMe(r.user); connectRealtime() }).catch(() => { setTok(null); setMe(null) })
    return () => disconnectRealtime()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onLogout = () => { disconnectRealtime(); setTok(null); setMe(null); setGate(consent ? 'login' : 'landing') }
  if (styleGuide) return <StyleGuide />
  if (privacy) return <Privacy />
  return (
    <>
      <Toaster />
      {inReset ? (
        <Auth
          key="reset"
          initialMode="reset"
          resetToken={resetToken}
          onBack={() => { leaveResetUrl(); setInReset(false); setGate('login'); setMe(null) }}
          onAuth={(u) => { leaveResetUrl(); setInReset(false); setMe(u); connectRealtime() }}
        />
      ) : me === undefined ? <div className="boot">Connexion…</div>
        : me && consent ? <OAuthConsent me={me} onSwitchAccount={onLogout} />
        : me ? <Shell me={me} onLogout={onLogout} onUpdate={setMe} />
        : gate === 'landing'
          ? <Landing onLogin={() => setGate('login')} onStart={() => setGate('signup')} />
          : (
            <Auth
              key={gate}
              initialMode={gate}
              onBack={() => setGate('landing')}
              onAuth={(u) => { setMe(u); connectRealtime() }}
            />
          )}
    </>
  )
}
