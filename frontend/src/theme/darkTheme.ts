export const colors = {
  background: '#0A0A0F',
  surface: '#12121A',
  card: '#1A1A28',
  cardAlt: '#1E1E30',
  border: '#2A2A40',
  primary: '#4A90FF',
  primaryDark: '#2563EB',
  primaryLight: '#7BB3FF',
  accent: '#7C3AED',
  accentLight: '#A78BFA',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  text: '#F0F0FF',
  textSecondary: '#9898B8',
  textMuted: '#5A5A78',
  white: '#FFFFFF',
  black: '#000000',
  gradientStart: '#0A0A0F',
  gradientEnd: '#12102A',
  chatBubbleUser: '#2563EB',
  chatBubbleOther: '#1E1E30',
  risk_low: '#10B981',
  risk_medium: '#F59E0B',
  risk_high: '#EF4444',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, color: colors.text, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 18, fontWeight: '600' as const, color: colors.text },
  h4: { fontSize: 16, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 14, fontWeight: '400' as const, color: colors.text },
  bodySecondary: { fontSize: 14, fontWeight: '400' as const, color: colors.textSecondary },
  small: { fontSize: 12, fontWeight: '400' as const, color: colors.textSecondary },
  label: { fontSize: 13, fontWeight: '500' as const, color: colors.textSecondary },
  button: { fontSize: 16, fontWeight: '600' as const, color: colors.white },
};

export const shadows = {
  card: {
    shadowColor: '#4A90FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  button: {
    shadowColor: '#4A90FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
};
