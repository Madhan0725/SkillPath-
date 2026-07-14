import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ScrollView, Alert, Platform, ActivityIndicator} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { addSkill, getRoles } from '../../src/api/api';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

const CATEGORIES = ['Programming', 'Data Science', 'Design', 'DevOps', 'Mobile', 'AI/ML', 'Web', 'Other'];

export default function SkillsScreen() {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [role, setRole] = useState('');
  const [roles, setRoles] = useState<any[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchRoles();
  }, []);

  const fetchRoles = async () => {
    try {
      const res = await getRoles();
      setRoles(res.data?.roles ?? []);
    } catch {
      Alert.alert('Error', 'Could not load roles.');
    } finally {
      setLoadingRoles(false);
    }
  };

  const handleAdd = async () => {
    if (!name.trim() || !category || !role) {
      Alert.alert('Required', 'Enter a skill name, select a category, and choose a role.');
      return;
    }
    setSaving(true);
    try {
      // Backend add_skill(role, skill, admin_email) expects role and skill name
      await addSkill({ role, name: name.trim() } as any);
      Alert.alert('Success', `Skill "${name}" added to ${role}!`);
      setName('');
      setDescription('');
      setCategory('');
      setRole('');
    } catch {
      Alert.alert('Error', 'Could not add skill.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Skill Management</Text>
        <Text style={styles.subtitle}>Add new skills to specific career paths.</Text>

        <Card style={styles.formCard}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Select Career Path (Role) *</Text>
            {loadingRoles ? (
              <ActivityIndicator color={colors.warning} />
            ) : (
              <View style={styles.roleGrid}>
                {roles.map((r) => (
                  <TouchableOpacity
                    key={r.role}
                    style={[styles.roleChip, role === r.role && styles.roleChipActive]}
                    onPress={() => setRole(r.role)}
                  >
                    <Text style={[styles.roleText, role === r.role && styles.roleTextActive]}>
                      {r.role.charAt(0).toUpperCase() + r.role.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
                {roles.length === 0 && (
                  <Text style={styles.emptyText}>No roles found. Create a role first.</Text>
                )}
              </View>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Skill Name *</Text>
            <View style={styles.inputRow}>
              <Ionicons name="flash" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="e.g., Python, React Native..."
                placeholderTextColor={colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Category *</Text>
            <View style={styles.categoryGrid}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity
                  key={c}
                  style={[styles.catChip, category === c && styles.catChipActive]}
                  onPress={() => setCategory(c)}
                >
                  <Text style={[styles.catText, category === c && styles.catTextActive]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.addBtn, (saving || roles.length === 0) && styles.btnDisabled]}
            onPress={handleAdd}
            disabled={saving || roles.length === 0}
          >
            <Ionicons name="add-circle" size={20} color={colors.black} />
            <Text style={styles.addBtnText}>{saving ? 'Adding Skill...' : 'Add Skill to Role'}</Text>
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
  inputGroup: { gap: 8 },
  label: { ...typography.label },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  roleChipActive: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.1)' },
  roleText: { ...typography.small, color: colors.textSecondary },
  roleTextActive: { color: colors.primary, fontWeight: '700' },
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: spacing.md,
  },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: Platform.OS === 'ios' ? 14 : 12 },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  catChipActive: { borderColor: colors.warning, backgroundColor: 'rgba(245,158,11,0.15)' },
  catText: { ...typography.small, color: colors.textSecondary },
  catTextActive: { color: colors.warning, fontWeight: '700' },
  addBtn: {
    backgroundColor: colors.warning, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center', flexDirection: 'row',
    justifyContent: 'center', gap: 8,
    shadowColor: colors.warning, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  btnDisabled: { opacity: 0.6 },
  addBtnText: { ...typography.button, color: colors.black },
  emptyText: { ...typography.bodySecondary, fontStyle: 'italic' },
});
