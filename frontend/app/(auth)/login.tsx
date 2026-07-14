import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { login as loginApi, getProfile } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';

const ROLES = ['user', 'mentor', 'admin'] as const;
type Role = typeof ROLES[number];

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('user');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please fill in all fields.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await loginApi({ email: email.trim(), password, role });
      const returnedRole: Role = res.data?.role || role;
      const sessionToken = res.data?.token || '';
      await login(email.trim(), returnedRole, sessionToken);

      // Admin skips profile check
      if (returnedRole === 'admin') {
        router.replace('/(admin)/dashboard');
        return;
      }

      // Check if profile exists for user/mentor
      try {
        const profileRes = await getProfile(email.trim(), returnedRole);
        if (profileRes.data?.exists) {
          // Profile exists → go to dashboard
          if (returnedRole === 'mentor') router.replace('/(mentor)/dashboard');
          else router.replace('/(user)/dashboard');
        } else {
          // No profile → go to role selection / setup
          router.replace('/profile-select' as any);
        }
      } catch (profileErr) {
        console.error('Profile check failed:', profileErr);
        // If profile check fails, go to dashboard anyway
        if (returnedRole === 'mentor') router.replace('/(mentor)/dashboard');
        else router.replace('/(user)/dashboard');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      const msg = err?.response?.data?.error || err?.response?.data?.message || err?.response?.data?.detail || 'Login failed. Please check your credentials.';
      setError(msg);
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoEmoji}>⚡</Text>
          </View>
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to continue your journey</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Role Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>I am a...</Text>
            <View style={styles.roleRow}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.roleBtn, role === r && styles.roleBtnActive]}
                  onPress={() => setRole(r)}
                >
                  <Text style={[styles.roleBtnText, role === r && styles.roleBtnTextActive]}>
                    {r.charAt(0).toUpperCase() + r.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputRow}>
              <Ionicons name="mail" size={18} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={styles.inputRow}>
              <Ionicons name="lock-closed" size={18} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Enter your password"
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPass}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeIcon}>
                <Ionicons name={showPass ? 'eye-off' : 'eye'} size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity onPress={() => router.push('/(auth)/forgot')} style={styles.forgotLink}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText}>{loading ? 'Signing in...' : 'Sign In'}</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Don&apos;t have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
            <Text style={styles.footerLink}>Create one</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: spacing.lg, justifyContent: 'center', paddingTop: 60 },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: colors.card, borderWidth: 2,
    borderColor: colors.primary, alignItems: 'center',
    justifyContent: 'center', marginBottom: spacing.md,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5, shadowRadius: 12, elevation: 8,
  },
  logoEmoji: { fontSize: 36 },
  title: { ...typography.h1, textAlign: 'center' },
  subtitle: { ...typography.bodySecondary, textAlign: 'center', marginTop: 6 },
  form: { gap: spacing.md },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1,
    borderColor: colors.danger, borderRadius: radius.md, padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  inputGroup: { gap: 6 },
  label: { ...typography.label },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleBtn: {
    flex: 1, paddingVertical: 11, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center',
    backgroundColor: colors.card,
  },
  roleBtnActive: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.15)' },
  roleBtnText: { fontSize: 13, fontWeight: '500', color: colors.textSecondary },
  roleBtnTextActive: { color: colors.primary, fontWeight: '700' },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md,
  },
  inputIcon: { marginRight: 10 },
  input: {
    flex: 1, color: colors.text, fontSize: 15,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12,
  },
  eyeIcon: { padding: 4 },
  forgotLink: { alignSelf: 'flex-end' },
  forgotText: { color: colors.primary, fontSize: 13, fontWeight: '500' },
  btn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center', marginTop: spacing.sm,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 6,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { ...typography.button },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl },
  footerText: { ...typography.bodySecondary },
  footerLink: { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
