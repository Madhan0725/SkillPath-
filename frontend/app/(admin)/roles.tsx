import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ScrollView, Alert, Platform} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addRole } from '../../src/api/api';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

const ALL_PERMISSIONS = [
  { key: 'view_students', label: 'View Students' },
  { key: 'manage_tasks', label: 'Manage Tasks' },
  { key: 'view_analytics', label: 'View Analytics' },
  { key: 'schedule_review', label: 'Schedule Reviews' },
  { key: 'send_broadcast', label: 'Send Broadcasts' },
  { key: 'manage_users', label: 'Manage Users' },
  { key: 'approve_mentor', label: 'Approve Mentors' },
  { key: 'manage_skills', label: 'Manage Skills' },
];

export default function RolesScreen() {
  const [roleName, setRoleName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!roleName.trim()) { Alert.alert('Required', 'Enter a role name.'); return; }
    setSaving(true);
    try {
      await addRole({ name: roleName.trim() } as any);
      Alert.alert('Success', `Role "${roleName}" created successfully!`);
      setRoleName('');
      setDescription('');
    } catch {
      Alert.alert('Error', 'Could not create role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Career Paths (Roles)</Text>
        <Text style={styles.subtitle}>Define new target roles for students to choose from.</Text>

        <Card style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Role Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Frontend Developer, AI Engineer..."
              placeholderTextColor={colors.textMuted}
              value={roleName}
              onChangeText={setRoleName}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe the career path..."
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.btnDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            <Ionicons name="briefcase" size={18} color={colors.white} />
            <Text style={styles.saveBtnText}>{saving ? 'Creating role...' : 'Create Career Path'}</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: 40 },
  title: { ...typography.h2, marginBottom: 4 },
  subtitle: { ...typography.bodySecondary, marginBottom: spacing.lg },
  formCard: { gap: spacing.md },
  inputGroup: { gap: 6 },
  label: { ...typography.label, marginBottom: 4 },
  input: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12, color: colors.text, fontSize: 15,
  },
  textArea: { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' },
  saveBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center', flexDirection: 'row',
    justifyContent: 'center', gap: 8,
    shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  btnDisabled: { opacity: 0.6 },
  saveBtnText: { ...typography.button },
});
