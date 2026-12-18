import { useCallback, useState } from 'react'
import { Dimensions, FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native'
import { Avatar, Banner, Button, EmptyState, Ic, Sheet, SkeletonList, type IconName } from '@/components/ui'
import { api, mediaUrl } from '@/lib/api'
import { getLang, t, useI18n } from '@/lib/i18n'
import type { Notification } from '@/lib/types'
import { useTheme } from '@/theme/ThemeProvider'
import { radius } from '@/theme/tokens'

/* Panneau des notifications — portage de la `Modal` de
   `planii-vite/src/components/Notifications.tsx`.
   Sur mobile c'est une feuille : liste virtualisée, non-lues distinguées par un
   point ET une graisse (jamais la couleur seule), suppression par ligne, et
   « tout marquer comme lu » explicite en pied — l'ouverture ne marque plus tout
   comme lu au passage, sinon le nouveau devient invisible au moment même où on
   vient le lire. */

const ICON: Record<string, IconName> = {
  project_deleted: 'trash',
  project_updated: 'edit',
  task_created: 'plus',
  invite_created: 'user-plus',
  project_joined: 'users',
}

const fmtAt = (s: string): string => {
  try {
    return new Date(s).toLocaleString(getLang(), {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    })
  } catch { return '' }
}

export interface NotificationsSheetProps {
  open: boolean
  onClose: () => void
  /** `null` pendant le premier chargement. */
  items: Notification[] | null
  /** Message d'erreur du dernier chargement, s'il y en a un. */
  error?: string | null
  /** Nombre de non-lues — pilote le bouton « tout marquer comme lu ». */
  unread: number
  onMarkAllRead: () => void
  onDelete: (id: string) => void
  onRefresh: () => void
  refreshing?: boolean
  /** Ouvre le projet d'une notification (la feuille se ferme avant). */
  onOpenProject?: (id: string) => void
}

/** Types pour lesquels on sait écrire « {auteur} {action} {cible} » dans la langue de l'utilisateur (comme le web). */
const ACTOR_TYPES = new Set([
  'task_assigned', 'task_transferred', 'task_comment', 'task_attachment', 'task_reminder',
  'member_joined', 'member_left', 'project_updated', 'project_deleted',
  'appointment_created', 'appointment_updated',
])
/** Rappels sans auteur : un libellé remplace le nom. */
const SYSTEM_TYPES = new Set(['deadline', 'task_overdue'])
const isTask = (n: Notification) => n.type.startsWith('task_') || n.type === 'deadline'
const fileSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`)
const fileType = (name: string) => (name.split('.').pop() || '').slice(0, 4).toUpperCase()

type Tab = 'all' | 'tasks' | 'projects'

export function NotificationsSheet({
  open, onClose, items, error, unread, onMarkAllRead, onDelete, onRefresh, refreshing = false, onOpenProject,
}: NotificationsSheetProps) {
  const { c } = useTheme()
  useI18n()
  const [tab, setTab] = useState<Tab>('all')

  const renderItem = useCallback(({ item }: { item: Notification }) => (
    <Row n={item} onDelete={onDelete} onOpenProject={onOpenProject} />
  ), [onDelete, onOpenProject])

  const all = items ?? []
  const tasks = all.filter(isTask)
  const projects = all.filter((n) => !isTask(n))
  const shown = tab === 'tasks' ? tasks : tab === 'projects' ? projects : all
  const tabs: [Tab, string, number][] = [['all', t('notif.all'), all.length], ['tasks', t('notif.tasks'), tasks.length], ['projects', t('notif.projects'), projects.length]]

  /* La feuille se dimensionne sur son contenu : la liste doit être bornée pour
     défiler au lieu de déborder. */
  const maxHeight = Math.round(Dimensions.get('window').height * 0.52)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('notif.title')}
      scrollable={false}
      contentStyle={[s.body, s.fit]}
      actions={unread > 0 ? (
        <Button label={t('notif.readAll')} icon="check" variant="secondary" block onPress={onMarkAllRead} />
      ) : undefined}
    >
      {!!error && <Banner tone="danger" icon="alert" text={error} style={s.banner} />}

      {items !== null && items.length > 0 && (
        <View style={s.tabs} accessibilityRole="tablist">
          {tabs.map(([k, label, n]) => (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === k }}
              style={[s.tab, { backgroundColor: tab === k ? c.accentBg : c.surface2, borderColor: tab === k ? c.accent : 'transparent' }]}
            >
              <Text style={[s.tabTxt, { color: tab === k ? c.accent : c.muted }]}>{label} {n}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {items === null ? (
        <SkeletonList count={4} itemHeight={72} style={s.skel} />
      ) : shown.length === 0 ? (
        <EmptyState icon="bell" title={t('notif.empty')} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(n) => n.id}
          renderItem={renderItem}
          style={{ height: Math.min(maxHeight, Math.max(shown.length * 104, 140)) }}
          contentContainerStyle={s.list}
          ItemSeparatorComponent={() => <View style={[s.sep, { backgroundColor: c.line }]} />}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accent} colors={[c.accent]} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </Sheet>
  )
}

function Row({ n, onDelete, onOpenProject }: { n: Notification; onDelete: (id: string) => void; onOpenProject?: (id: string) => void }) {
  const { c } = useTheme()
  const at = fmtAt(n.at)
  const system = SYSTEM_TYPES.has(n.type) && !!n.target
  const composed = !system && !!n.actor && !!n.target && ACTOR_TYPES.has(n.type)
  // Les anciennes notifications (sans contexte) gardent leur titre et leur détail.
  const target = composed || system ? n.target! : null
  const content = n.comment || (composed || system ? (n.type.startsWith('appointment_') ? n.detail : '') : n.detail)
  const open = n.projectId && onOpenProject ? () => onOpenProject(n.projectId!) : null
  const label = `${n.read ? '' : 'Non lue — '}${composed ? `${n.actor!.name} ${t('na.' + n.type)} ${target}` : n.title}. ${at}`

  async function download() {
    if (!n.file) return
    try {
      const r = await api<{ url: string }>('GET', `/attachments/${n.file.id}/link?download=1`)
      await Linking.openURL(mediaUrl(r.url)!)
    } catch { /* lien indisponible */ }
  }

  return (
    <View accessible accessibilityLabel={label} style={[s.row, !n.read && { backgroundColor: c.accentBg }]}>
      {n.actor
        ? <Avatar name={n.actor.name} src={mediaUrl(n.actor.avatarUrl) ?? undefined} size={40} />
        : (
          <View style={[s.ico, { backgroundColor: n.read ? c.surface2 : c.surface }]}>
            <Ic name={system ? 'clock' : (ICON[n.type] || 'bell')} s={18} c={c.accent} />
          </View>
        )}

      <View style={s.main}>
        <View style={s.titleRow}>
          <Text style={[s.title, { color: c.text }]}>
            {composed && <><Text style={s.bold}>{n.actor!.name}</Text><Text style={{ color: c.muted }}> {t('na.' + n.type)} </Text></>}
            {system && <Text style={{ color: c.muted }}>{t('na.' + n.type)} </Text>}
            {target
              ? <Text style={s.bold} onPress={open ?? undefined}>{target}</Text>
              : <Text style={s.bold}>{n.title}</Text>}
          </Text>
          {!n.read && <View style={[s.dot, { backgroundColor: c.accent }]} accessibilityLabel={t('notif.unread')} />}
        </View>
        {!!at && <Text style={[s.at, { color: c.hint }]}>{at}{isTask(n) && n.projectName ? ` · ${n.projectName}` : ''}</Text>}
        {!!content && <Text style={[s.bubble, { color: c.text, backgroundColor: c.surface2 }]}>{content}</Text>}
        {n.file && (
          <View style={[s.file, { backgroundColor: c.surface2 }]}>
            <View style={[s.ftype, { borderColor: c.line, backgroundColor: c.surface }]}>
              <Text style={[s.ftypeTxt, { color: c.accent }]}>{fileType(n.file.name)}</Text>
            </View>
            <View style={s.fmain}>
              <Text numberOfLines={1} style={[s.fname, { color: c.text }]}>{n.file.name}</Text>
              <Text style={[s.at, { color: c.muted }]}>{fileType(n.file.name)} • {fileSize(n.file.size)}</Text>
            </View>
            <Pressable onPress={download} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t('files.download')} — ${n.file.name}`} style={s.del}>
              <Ic name="download" s={18} c={c.accent} />
            </Pressable>
          </View>
        )}
      </View>

      <Pressable
        onPress={() => onDelete(n.id)}
        accessibilityRole="button"
        accessibilityLabel={`${t('notif.clear')} — ${n.title}`}
        hitSlop={10}
        style={({ pressed }) => [s.del, { backgroundColor: pressed ? c.surface2 : 'transparent' }]}
      >
        <Ic name="x" s={16} c={c.muted} strokeWidth={2.1} />
      </Pressable>
    </View>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 0, paddingTop: 6 },
  /* Le corps de la feuille basse est en `flex: 1` : sans hauteur définie il s'écrase à 0
     (onglets coupés, liste invisible). On le dimensionne sur son contenu. */
  fit: { flex: 0, flexGrow: 0, flexShrink: 0 },
  banner: { marginHorizontal: 18 },
  skel: { paddingHorizontal: 18, paddingTop: 6 },
  list: { paddingBottom: 6 },
  sep: { height: StyleSheet.hairlineWidth, marginLeft: 68 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 18, paddingVertical: 12 },
  ico: { width: 32, height: 32, borderRadius: radius.small, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  title: { flex: 1, fontSize: 14.5, lineHeight: 20 },
  bold: { fontWeight: '700' },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingBottom: 8 },
  tab: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  tabTxt: { fontSize: 13, fontWeight: '700' },
  bubble: { fontSize: 13.5, lineHeight: 19, padding: 10, borderRadius: 10, marginTop: 6, overflow: 'hidden' },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 10, marginTop: 6 },
  ftype: { width: 38, height: 38, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ftypeTxt: { fontSize: 10, fontWeight: '800' },
  fmain: { flex: 1, minWidth: 0 },
  fname: { fontSize: 14, fontWeight: '700' },
  detail: { fontSize: 13, lineHeight: 18 },
  at: { fontSize: 11.5, marginTop: 1 },
  del: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
})
