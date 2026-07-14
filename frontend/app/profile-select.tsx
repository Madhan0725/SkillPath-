import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../src/context/AuthContext';
import { colors, spacing, radius, typography, shadows } from '../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ProfileSelectScreen() {
  const { login, user } = useAuth();

  const handleSelect = async (selectedRole: 'user' | 'mentor') => {
    // Update the session with the chosen role, keep existing email/token
    await login(user?.email || '', selectedRole, user?.token || '');
    if (selectedRole === 'user') {
      router.replace('/user/profile-setup' as any);
    } else {
      router.replace('/mentor/profile-setup' as any);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.iconCircle}>
            <Ionicons name="person-circle" size={48} color={colors.primary} />
          </View>
          <Text style={styles.title}>Who are you?</Text>
          <Text style={styles.subtitle}>
            Choose your role to set up your profile and get started
          </Text>
        </View>

        {/* Role Cards */}
        <View style={styles.cards}>
          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => handleSelect('user')}
            activeOpacity={0.85}
          >
            <View style={[styles.roleIcon, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="school" size={36} color={colors.primary} />
            </View>
            <Text style={styles.roleTitle}>I'm a Student</Text>
            <Text style={styles.roleDesc}>
              Track your learning journey, complete tasks, and build your skills
            </Text>
            <View style={styles.roleCta}>
              <Text style={styles.roleCtaText}>Continue as Student</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => handleSelect('mentor')}
            activeOpacity={0.85}
          >
            <View style={[styles.roleIcon, { backgroundColor: `${colors.accentLight}20` }]}>
              <Ionicons name="people" size={36} color={colors.accentLight} />
            </View>
            <Text style={styles.roleTitle}>I'm a Mentor</Text>
            <Text style={styles.roleDesc}>
              Guide students, schedule reviews, and track your mentees' progress
            </Text>
            <View style={styles.roleCta}>
              <Text style={[styles.roleCtaText, { color: colors.accentLight }]}>Continue as Mentor</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.accentLight} />
            </View>
          </TouchableOpacity>
        </View>

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  header:    { alignItems: 'center', marginBottom: spacing.xl },
  iconCircle: {
    width: 90, height: 90, borderRadius: 45,
    backgroundColor: `${colors.primary}15`,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.md,
    borderWidth: 2, borderColor: `${colors.primary}30`,
  },
  title:    { ...typography.h1, textAlign: 'center', marginBottom: spacing.sm },
  subtitle: { ...typography.bodySecondary, textAlign: 'center', lineHeight: 22 },

  cards:    { gap: spacing.md },
  roleCard: {
    backgroundColor: colors.card, borderRadius: radius.xl,
    padding: spacing.lg, gap: spacing.sm,
    borderWidth: 1, borderColor: colors.border,
    ...shadows.card,
  },
  roleIcon: {
    width: 64, height: 64, borderRadius: radius.lg,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  roleTitle: { ...typography.h3 },
  roleDesc:  { ...typography.bodySecondary, lineHeight: 20 },
  roleCta:   { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
  roleCtaText: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
