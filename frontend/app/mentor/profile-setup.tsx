import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getProfile, saveProfile, updateProfile } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { colors, spacing, radius, typography, shadows } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

const FIELDS: { key: string; label: string; icon: string; numeric?: boolean }[] = [
  { key: 'name',           label: 'Full Name',      icon: 'person-outline' },
  { key: 'age',            label: 'Age',            icon: 'calendar-outline', numeric: true },
  { key: 'university',     label: 'University',     icon: 'school-outline' },
  { key: 'specialization', label: 'Specialization', icon: 'star-outline' },
  { key: 'experience',     label: 'Experience',     icon: 'time-outline' },
];

type FormData = Record<string, string>;

export default function MentorProfileSetup() {
  const { user } = useAuth();
  const email = user?.email || '';

  const [form, setForm]       = useState<FormData>({});
  const [isEdit, setIsEdit]   = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getProfile(email, 'mentor');
        if (res.data.exists && res.data.data) {
          const d = res.data.data;
          const prefilled: FormData = {};
          FIELDS.forEach(f => { if (d[f.key]) prefilled[f.key] = String(d[f.key]); });
          setForm(prefilled);
          setIsEdit(true);
        }
      } catch { /* no existing profile */ }
      finally { setLoading(false); }
    })();
  }, []);

  const update = (key: string, val: string) =>
    setForm(prev => ({ ...prev, [key]: val }));

  const handleSave = async () => {
    if (!form.name?.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string | number> = { email, role: 'mentor' };
      FIELDS.forEach(f => { if (form[f.key]) payload[f.key] = form[f.key]!; });

      if (isEdit) {
        await updateProfile(payload);
      } else {
        await saveProfile(payload);
      }
      router.replace('/(mentor)/dashboard');
    } catch {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accentLight} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="people" size={32} color={colors.accentLight} />
            </View>
            <Text style={styles.title}>{isEdit ? 'Edit Profile' : 'Mentor Profile Setup'}</Text>
            <Text style={styles.subtitle}>
              {isEdit ? 'Update your information below' : 'Tell us about your expertise'}
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            {FIELDS.map((f, i) => (
              <View key={f.key} style={[styles.field, i > 0 && styles.fieldBorder]}>
                <View style={styles.fieldLabel}>
                  <Ionicons name={f.icon as any} size={15} color={colors.textMuted} />
                  <Text style={styles.label}>{f.label}</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={form[f.key] || ''}
                  onChangeText={v => update(f.key, v)}
                  placeholder={`Enter ${f.label.toLowerCase()}`}
                  placeholderTextColor={colors.textMuted}
                  keyboardType={f.numeric ? 'numeric' : 'default'}
                />
              </View>
            ))}

            <View style={[styles.field, styles.fieldBorder]}>
              <View style={styles.fieldLabel}>
                <Ionicons name="mail-outline" size={15} color={colors.textMuted} />
                <Text style={styles.label}>Email (readonly)</Text>
              </View>
              <View style={styles.readonlyInput}>
                <Text style={styles.readonlyText}>{email}</Text>
              </View>
            </View>
          </View>

          {/* Save Button */}
          <TouchableOpacity
            style={[styles.btn, saving && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving
              ? <ActivityIndicator color={colors.white} size="small" />
              : <>
                  <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                  <Text style={styles.btnText}>
                    {isEdit ? 'Update Profile' : 'Save & Continue'}
                  </Text>
                </>
            }
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: spacing.lg, paddingBottom: 40 },

  header:     { alignItems: 'center', marginBottom: spacing.xl },
  iconCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: `${colors.accentLight}18`,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.md,
    borderWidth: 2, borderColor: `${colors.accentLight}35`,
  },
  title:    { ...typography.h2, textAlign: 'center', marginBottom: 6 },
  subtitle: { ...typography.bodySecondary, textAlign: 'center' },

  card: {
    backgroundColor: colors.card, borderRadius: radius.xl,
    borderWidth: 1, borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.card,
    overflow: 'hidden',
  },
  field:        { padding: spacing.md },
  fieldBorder:  { borderTopWidth: 1, borderTopColor: colors.border },
  fieldLabel:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  label:        { ...typography.label },
  input: {
    backgroundColor: colors.surface, color: colors.text,
    borderRadius: radius.md, paddingHorizontal: spacing.md,
    paddingVertical: 10, fontSize: 14,
    borderWidth: 1, borderColor: colors.border,
  },
  readonlyInput: {
    backgroundColor: `${colors.surface}80`,
    borderRadius: radius.md, paddingHorizontal: spacing.md,
    paddingVertical: 10, borderWidth: 1, borderColor: colors.border,
  },
  readonlyText: { ...typography.body, color: colors.textSecondary },

  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: colors.accentLight,
    paddingVertical: 15, borderRadius: radius.lg,
    ...shadows.button,
  },
  btnText: { ...typography.button },
});
