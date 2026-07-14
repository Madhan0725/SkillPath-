/**
 * KeyboardSafeView — reusable keyboard-aware screen wrapper.
 *
 * Usage:
 *   <KeyboardSafeView>
 *     <YourContent />
 *   </KeyboardSafeView>
 *
 * Handles:
 *  - KeyboardAvoidingView with correct per-platform behavior
 *  - ScrollView with flexGrow + keyboardShouldPersistTaps
 *  - SafeAreaView for notch / status-bar insets
 */
import React from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Platform,
  ViewStyle,
  StyleProp,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/darkTheme';

interface Props {
  children: React.ReactNode;
  /** Extra style applied to the ScrollView's contentContainer */
  contentStyle?: StyleProp<ViewStyle>;
  /** Set false to disable scrolling (rare, not recommended for forms) */
  scrollable?: boolean;
}

export default function KeyboardSafeView({
  children,
  contentStyle,
  scrollable = true,
}: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {scrollable ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[styles.content, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  kav: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
