import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect'
import { useTheme } from '@/theme/ThemeProvider'

/* Bouton rond d'en-tête (cloche, aide). Sur iPhone sous iOS 26 : vrai verre Liquid Glass
   du système, réactif au toucher. Ailleurs (iOS plus ancien, Android) : le rond habituel. */

const glass = (() => {
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable() } catch { return false }
})()

export function GlassButton({
  onPress, label, children, style, size = 40,
}: { onPress: () => void; label: string; children: ReactNode; style?: StyleProp<ViewStyle>; size?: number }) {
  const { c, dark } = useTheme()
  const box = { width: size, height: size, borderRadius: size / 2 }

  if (glass) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive colorScheme={dark ? 'dark' : 'light'} style={[box, style]}>
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={[box, s.center]}>
          {children}
        </Pressable>
      </GlassView>
    )
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [box, s.center, { borderWidth: 1, borderColor: c.line, backgroundColor: pressed ? c.surface2 : c.surface }, style]}
    >
      {children}
    </Pressable>
  )
}

const s = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } })
