import React, { ReactNode } from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { colors, radius, shadows, spacing } from '../../src/theme/darkTheme';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'alt';
}

export const Card = ({ children, style, variant = 'default' }: CardProps) => (
  <View
    style={[
      styles.card,
      variant === 'alt' && styles.cardAlt,
      style,
    ]}
  >
    {children}
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  cardAlt: {
    backgroundColor: colors.cardAlt,
  },
});
