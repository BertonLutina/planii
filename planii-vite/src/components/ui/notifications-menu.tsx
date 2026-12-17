import React from 'react'
import { Bell, CheckCheck, Clock, Download, Settings, X } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { mediaUrl } from '@/lib/api'
import { getLang, useI18n } from '@/lib/i18n'
import type { Notification } from '@/lib/types'

/** Types pour lesquels on sait écrire « {auteur} {action} {cible} » dans la langue de l'utilisateur. */
const ACTOR_TYPES = new Set([
  'task_assigned', 'task_transferred', 'task_comment', 'task_attachment', 'task_reminder',
  'member_joined', 'member_left', 'project_updated', 'project_deleted',
  'appointment_created', 'appointment_updated',
])
/** Rappels sans auteur : un libellé remplace le nom. */
const SYSTEM_TYPES = new Set(['deadline', 'task_overdue'])
const isTask = (n: Notification) => n.type.startsWith('task_') || n.type === 'deadline'

function when(iso: string) {
  const d = new Date(iso)
  const lang = getLang()
  const sec = Math.round((d.getTime() - Date.now()) / 1000)
  const rel = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  const [value, unit]: [number, Intl.RelativeTimeFormatUnit] =
    Math.abs(sec) < 3600 ? [Math.round(sec / 60), 'minute']
      : Math.abs(sec) < 86400 ? [Math.round(sec / 3600), 'hour']
        : [Math.round(sec / 86400), 'day']
  const recent = Math.abs(sec) < 6 * 86400
  return {
    timestamp: new Intl.DateTimeFormat(lang, recent
      ? { weekday: 'long', hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d),
    timeAgo: rel.format(value, unit),
  }
}

const fileSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`
const fileType = (name: string) => (name.split('.').pop() || '').slice(0, 4).toUpperCase()

type ItemProps = {
  notification: Notification
  onOpenProject?: (id: string) => void
  onRemove: (id: string) => void
  onDownload: (fileId: string, name: string) => void
}

function NotificationItem({ notification: n, onOpenProject, onRemove, onDownload }: ItemProps) {
  const { t } = useI18n()
  const { timestamp, timeAgo } = when(n.at)
  const system = SYSTEM_TYPES.has(n.type) && !!n.target
  const composed = !system && !!n.actor && !!n.target && ACTOR_TYPES.has(n.type)
  // Les anciennes notifications (sans contexte) gardent leur titre et leur détail.
  const target = composed || system ? n.target! : null
  const content = n.comment || (composed || system ? (n.type.startsWith('appointment_') ? n.detail : '') : n.detail)
  const open = n.projectId && onOpenProject ? () => onOpenProject(n.projectId!) : null

  return (
    <li className="group w-full py-4 first:pt-0 last:pb-0">
      <div className="flex gap-3">
        <Avatar className="h-11 w-11">
          {n.actor && <AvatarImage src={mediaUrl(n.actor.avatarUrl) || undefined} alt="" className="object-cover ring-1 ring-border" />}
          <AvatarFallback>
            {n.actor ? n.actor.name.slice(0, 1).toUpperCase() : system ? <Clock size={18} aria-hidden /> : <Bell size={18} aria-hidden />}
          </AvatarFallback>
        </Avatar>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 break-words text-sm">
                {composed && <><span className="font-medium">{n.actor!.name}</span><span className="text-muted-foreground"> {t('na.' + n.type)} </span></>}
                {system && <span className="text-muted-foreground">{t('na.' + n.type)} </span>}
                {target
                  ? open
                    ? <button type="button" onClick={open} className="border-0 bg-transparent p-0 text-left font-medium text-foreground hover:underline">{target}</button>
                    : <span className="font-medium">{target}</span>
                  : <span className="font-medium">{n.title}</span>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"><span className="sr-only">{t('notif.unread')}</span></span>}
                <button type="button" onClick={() => onRemove(n.id)} aria-label={t('notif.clear')} title={t('notif.clear')}
                  className="flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground sm:opacity-0 sm:focus-visible:opacity-100 sm:group-hover:opacity-100">
                  <X size={14} aria-hidden />
                </button>
              </div>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="min-w-0 truncate">{timestamp}{isTask(n) && n.projectName ? ` · ${n.projectName}` : ''}</span>
              <span className="shrink-0">{timeAgo}</span>
            </div>
          </div>

          {content && <div className="whitespace-pre-line break-words rounded-lg bg-muted p-2.5 text-sm">{content}</div>}

          {n.file && (
            <div className="flex items-center gap-2 rounded-lg bg-muted p-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-[10px] font-semibold text-primary">
                {fileType(n.file.name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{n.file.name}</div>
                <div className="text-xs text-muted-foreground">{fileType(n.file.name)} • {fileSize(n.file.size)}</div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onDownload(n.file!.id, n.file!.name)}
                aria-label={t('files.download') + ' — ' + n.file.name}>
                <Download size={16} aria-hidden />
              </Button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export type NotificationsMenuProps = {
  notifications: Notification[]
  onMarkAllRead: () => void
  onRemove: (id: string) => void
  onDownload: (fileId: string, name: string) => void
  onClose: () => void
  onSettings?: () => void
  onOpenProject?: (id: string) => void
  titleId?: string
}

export function NotificationsMenu({ notifications, onMarkAllRead, onRemove, onDownload, onClose, onSettings, onOpenProject, titleId }: NotificationsMenuProps) {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = React.useState('all')
  const tasks = notifications.filter(isTask)
  const projects = notifications.filter((n) => !isTask(n))
  const shown = activeTab === 'tasks' ? tasks : activeTab === 'projects' ? projects : notifications
  const iconBtn = 'h-8 w-8 text-muted-foreground'

  return (
    <Card className="flex max-h-full w-full max-w-[520px] flex-col gap-4 p-4 text-left md:p-6">
      <CardHeader className="p-0">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="m-0 text-base font-semibold leading-none">{t('notif.title')}</h2>
          <div className="flex items-center gap-1">
            <Button className={iconBtn} variant="ghost" size="icon" onClick={onMarkAllRead} disabled={!notifications.some((n) => !n.read)}
              aria-label={t('notif.readAll')} title={t('notif.readAll')}>
              <CheckCheck size={18} aria-hidden />
            </Button>
            {onSettings && (
              <Button className={iconBtn} variant="ghost" size="icon" onClick={onSettings} aria-label={t('notif.settings')} title={t('notif.settings')}>
                <Settings size={18} aria-hidden />
              </Button>
            )}
            <Button className={iconBtn} variant="ghost" size="icon" onClick={onClose} aria-label={t('action.close')} title={t('action.close')}>
              <X size={18} aria-hidden />
            </Button>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList>
            <TabsTrigger value="all">{t('notif.all')} <Badge variant="secondary">{notifications.length}</Badge></TabsTrigger>
            <TabsTrigger value="tasks">{t('notif.tasks')} <Badge variant="secondary">{tasks.length}</Badge></TabsTrigger>
            <TabsTrigger value="projects">{t('notif.projects')} <Badge variant="secondary">{projects.length}</Badge></TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-y-auto p-0">
        {shown.length > 0 ? (
          <ul className="m-0 list-none divide-y divide-dashed divide-border p-0">
            {shown.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpenProject={onOpenProject} onRemove={onRemove} onDownload={onDownload} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
            <div className="rounded-full bg-muted p-4 text-muted-foreground"><Bell size={24} aria-hidden /></div>
            <p className="m-0 text-sm font-medium text-muted-foreground">{t('notif.empty')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
