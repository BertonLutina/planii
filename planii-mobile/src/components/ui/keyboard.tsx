import { forwardRef } from 'react'
import type { ScrollView, ScrollViewProps } from 'react-native'
import { KeyboardAwareScrollView, type KeyboardAwareScrollViewProps } from 'react-native-keyboard-controller'

/** Zone défilante d'un formulaire : le champ actif (et le curseur d'un textarea
 *  qui grandit) reste au-dessus du clavier, et tout le contenu reste atteignable
 *  en faisant défiler. À utiliser à la place de `ScrollView` dès qu'il y a une saisie. */
export const FormScroll = forwardRef<ScrollView, KeyboardAwareScrollViewProps>(
  function FormScroll({ bottomOffset = 24, ...rest }, ref) {
    return (
      <KeyboardAwareScrollView
        ref={ref as never}
        bottomOffset={bottomOffset}
        keyboardShouldPersistTaps="handled"
        {...rest}
      />
    )
  },
)

/** Même comportement pour une `FlatList` : `renderScrollComponent={renderFormScroll}`. */
export const renderFormScroll = (props: ScrollViewProps) => <FormScroll {...props} />
