import React from 'react';
import { Platform, ScrollView, ScrollViewProps } from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardAwareScrollViewProps,
  KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

type Props = KeyboardAwareScrollViewProps & ScrollViewProps;

export const KeyboardAwareScrollViewCompat = React.forwardRef<
  KeyboardAwareScrollViewRef,
  Props
>(function KeyboardAwareScrollViewCompat(
  { children, bottomOffset: _bottomOffset, keyboardShouldPersistTaps = 'handled', ...props },
  ref,
) {
  if (Platform.OS === 'web') {
    return (
      <ScrollView
        ref={ref as React.Ref<React.ElementRef<typeof ScrollView>>}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        {...props}
      >
        {children}
      </ScrollView>
    );
  }
  return (
    <KeyboardAwareScrollView
      ref={ref}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      {...props}
    >
      {children}
    </KeyboardAwareScrollView>
  );
});
