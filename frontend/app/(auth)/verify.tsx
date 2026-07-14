import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { verifyOtp } from '../../src/api/api';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';

export default function VerifyScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async () => {
    if (!otp.trim() || otp.length < 4) { setError('Please enter the OTP.'); return; }
    setError('');
    setLoading(true);
    try {
      await verifyOtp({ email: email ?? '', otp: otp.trim() });
      router.push({ pathname: '/(auth)/change-password', params: { email, otp: otp.trim() } });
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.response?.data?.detail || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.iconContainer}>
          <Ionicons name="shield-checkmark" size={48} color={colors.primary} />
        </View>

        <Text style={styles.title}>Verify OTP</Text>
        <Text style={styles.subtitle}>
          We sent a code to{'\n'}<Text style={{ color: colors.primary }}>{email}</Text>
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>OTP Code</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="• • • • • •"
            placeholderTextColor={colors.textMuted}
            value={otp}
            onChangeText={setOtp}
            keyboardType="number-pad"
            maxLength={6}
            textAlign="center"
          />
        </View>

        <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleVerify} disabled={loading}>
          <Text style={styles.btnText}>{loading ? 'Verifying...' : 'Verify OTP'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.resendBtn} onPress={() => router.back()}>
          <Text style={styles.resendText}>Didn't receive? </Text>
          <Text style={styles.resendLink}>Resend OTP</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg, paddingTop: 60 },
  backBtn: { marginBottom: spacing.xl },
  iconContainer: { alignItems: 'center', marginBottom: spacing.lg },
  title: { ...typography.h1, textAlign: 'center', marginBottom: 8 },
  subtitle: { ...typography.bodySecondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 24 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1,
    borderColor: colors.danger, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  inputGroup: { gap: 6, marginBottom: spacing.md },
  label: { ...typography.label, textAlign: 'center' },
  otpInput: {
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 2,
    borderColor: colors.primary, paddingVertical: 20, fontSize: 28,
    letterSpacing: 12, color: colors.text, textAlign: 'center',
  },
  btn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center',
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { ...typography.button },
  resendBtn: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg },
  resendText: { ...typography.bodySecondary },
  resendLink: { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
