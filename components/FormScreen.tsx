import { common } from '@/src/theme';
import { HeaderHeightContext } from '@react-navigation/elements';
import React, { useContext } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleProp, ViewStyle } from 'react-native';

interface FormScreenProps {
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Scrolling body for any screen with text fields. Keeps the focused field above
 * the keyboard: iOS adjusts the scroll view itself, while Android needs the view
 * to shrink because edge-to-edge apps are no longer resized by the system.
 */
export default function FormScreen({ children, contentStyle, style }: FormScreenProps) {
  const headerHeight = useContext(HeaderHeightContext) ?? 0;

  return (
    <KeyboardAvoidingView
      style={[common.screen, style]}
      behavior="padding"
      enabled={Platform.OS === 'android'}
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        contentContainerStyle={[common.content, contentStyle]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
