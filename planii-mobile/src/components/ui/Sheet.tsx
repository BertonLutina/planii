import type { ReactNode } from 'react'
import {
  Modal as RNModal, Pressable,
  StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle,
} from 'react-native'
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ic } from '@/components/Icon'
import { t } from '@/lib/i18n'
import { usePv, useTheme } from '@/theme/ThemeProvider'
import { FormScroll } from './keyboard'
import { useReduceMotion } from './useReduceMotion'

export interface SheetProps {
  /** Contrôle l'affichage. Ne montez pas deux feuilles l'une sur l'autre. */
  open: boolean
  onClose: () => void
  /** Titre de la feuille — obligatoire pour l'accessibilité. */
  title?: string
  children?: ReactNode
  /** Pied collant : boutons d'action (bouton principal en premier). */
  actions?: ReactNode
  /** Corps défilant (défaut : oui). Passez `false` pour gérer vous-même un FlatList. */
  scrollable?: boolean
  /** Cache la croix (rare — laissez-la sauf sur un flux obligatoire). */
  hideClose?: boolean
  contentStyle?: StyleProp<ViewStyle>
  /**
   * `bottom` (défaut) — feuille ancrée en bas, pour les menus d'action et tout
   * ce qui se manipule au pouce.
   * `center` — boîte de dialogue centrée, pour un choix court dans une liste :
   * l'œil reste au milieu de l'écran au lieu de descendre en bas.
   */
  placement?: 'bottom' | 'center'
  /** `pv` — habillage de la page projet (prototype v3) : fond `surface`, coins 24, titre 22, pied à filet. */
  variant?: 'default' | 'pv'
}

/** Feuille modale — ancrée en bas par défaut, centrée avec `placement="center"`.
 *  Voile `scrim`, titre + fermeture, clavier évité, corps défilant, pied collant.
 *  Dans les deux cas la hauteur est plafonnée et le corps défile au-delà. */
export function Sheet({
  open, onClose, title, children, actions,
  scrollable = true, hideClose = false, contentStyle, placement = 'bottom', variant = 'default',
}: SheetProps) {
  const { c } = useTheme()
  const pv = usePv()
  const isPv = variant === 'pv'
  const insets = useSafeAreaInsets()
  const reduce = useReduceMotion()
  const centered = placement === 'center'
  // Hauteur maxi en pixels, pas en pourcentage : un « 78% » se calcule sur le
  // parent, et si celui-ci n'a pas de hauteur définie il ne résout pas — la
  // boîte s'écrase alors sur son en-tête et le corps disparaît.
  const { height: winH } = useWindowDimensions()
  // Clavier ouvert : la feuille se cale sur la place qui reste au-dessus de lui.
  const kbOpen = useKeyboardState((k) => k.isVisible)
  const kbHeight = useKeyboardState((k) => k.height)
  const room = winH - (kbOpen ? kbHeight : 0) - insets.top - 8
  const cap = (ratio: number) => Math.min(Math.round(winH * ratio), Math.round(room))

  const body = scrollable
    ? (
      <FormScroll
        style={s.scroll}
        contentContainerStyle={[s.scrollInner, isPv && s.bodyPv, contentStyle]}
        showsVerticalScrollIndicator={false}
        // le pied d'actions reste au-dessus du clavier : le champ doit le dépasser.
        bottomOffset={actions ? 96 : 24}
      >
        {children}
      </FormScroll>
    )
    : (
      /* `flex: 1` seulement pour la feuille basse, qui remplit l'espace laissé.
         Sur la boîte centrée il imposerait `flexBasis: 0` : le corps ne
         compterait plus dans la hauteur de la boîte, qui s'écraserait sur son
         en-tête pendant que le contenu déborde par-dessus la page. */
      <View style={[s.scrollInner, centered ? null : s.flex, contentStyle]}>{children}</View>
    )

  return (
    <RNModal
      visible={open}
      transparent
      statusBarTranslucent
      presentationStyle="overFullScreen"
      animationType={reduce || centered ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={centered ? s.rootCenter : s.root}>
        <Pressable
          style={[s.scrim, { backgroundColor: c.scrim }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('action.close')}
        />
        <KeyboardAvoidingView
          behavior="padding"
          style={centered ? s.kavCenter : s.kav}
          pointerEvents="box-none"
        >
          <View
            accessibilityViewIsModal
            style={[
              centered ? s.dialog : s.sheet,
              { maxHeight: cap(centered ? 0.78 : 0.9) },
              isPv && !centered && { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 0, borderWidth: 1, borderBottomWidth: 0, borderColor: pv.line2, maxHeight: cap(0.92) },
              { backgroundColor: isPv ? pv.surface : c.surface },
              // En bas, on dégage l'indicateur d'accueil ; centré, il n'y a rien à dégager.
              centered ? null : { paddingBottom: (kbOpen ? 0 : insets.bottom) + 12 },
            ]}
          >
            {!centered && !isPv && <View style={[s.handle, { backgroundColor: c.lineStrong }]} />}
            {(!!title || !hideClose) && (
              <View style={[s.head, { borderBottomColor: c.line }, isPv && s.headPv]}>
                <Text numberOfLines={2} style={[s.title, { color: c.text }, isPv && s.titlePv]}>{title}</Text>
                {!hideClose && (
                  <Pressable
                    onPress={onClose}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={t('action.close')}
                    style={({ pressed }) => [
                      s.close,
                      isPv
                        ? { width: 32, height: 32, borderRadius: 10, borderWidth: 0, backgroundColor: pressed ? pv.col2 : 'transparent' }
                        : { borderColor: c.line, backgroundColor: pressed ? c.surface2 : 'transparent' },
                    ]}
                  >
                    <Ic name="x" s={isPv ? 18 : 17} c={isPv ? pv.hint : c.muted} strokeWidth={2.1} />
                  </Pressable>
                )}
              </View>
            )}
            {body}
            {!!actions && (
              <View
                style={[
                  s.actions,
                  { borderTopColor: c.line, backgroundColor: isPv ? pv.surface : c.surface },
                  isPv && s.actionsPv,
                ]}
              >
                {actions}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </RNModal>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  // Centré : la boîte est au milieu, avec une gouttière pour ne jamais toucher les bords.
  rootCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // flex : le conteneur couvre l'écran, son retrait bas remonte la feuille au-dessus du clavier.
  kav: { flex: 1, justifyContent: 'flex-end' },
  // flex : donne au conteneur une hauteur définie, sans quoi la boîte centrée
  // n'a aucune référence verticale.
  kavCenter: { flex: 1, width: '100%', maxWidth: 420, justifyContent: 'center' },
  flex: { flex: 1 },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, flexShrink: 1, paddingTop: 8 },
  /* Largeur pleine (plafonnée à 420) pour qu'aucun libellé ne soit tronqué ;
     hauteur plafonnée à 78 % — au-delà, le corps défile. */
  dialog: {
    width: '100%', borderRadius: 20, overflow: 'hidden', paddingTop: 16, paddingBottom: 12,
    shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 28, shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 18, paddingBottom: 12, borderBottomWidth: 1,
  },
  title: { flex: 1, fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  close: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // flexShrink : sans lui, le corps déborde du plafond de hauteur au lieu de défiler.
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollInner: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1 },
  headPv: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 6, borderBottomWidth: 0 },
  bodyPv: { paddingHorizontal: 20, paddingTop: 14 },
  titlePv: { fontSize: 22, letterSpacing: -0.55 },
  actionsPv: { paddingHorizontal: 20, paddingTop: 18, marginTop: 8 },
})
