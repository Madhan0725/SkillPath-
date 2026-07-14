import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { adminDashboard } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface AdminStats {
  total_users: number;
  total_mentors: number;
  pending_approvals: number;
  active_exams: number;
  total_certificates: number;
  high_risk_users: number;
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const res = await adminDashboard();
      setStats(res.data);
      setError('');
    } catch {
      setError('Failed to load admin dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <LoadingSpinner fullScreen message="Loading admin panel..." />;

  const statCards = [
    { label: 'Total Users', value: stats?.total_users ?? 0, icon: 'people', color: colors.primary },
    { label: 'Mentors', value: stats?.total_mentors ?? 0, icon: 'person-circle', color: colors.accentLight },
    { label: 'Pending', value: stats?.pending_approvals ?? 0, icon: 'time', color: colors.warning },
    { label: 'Active Exams', value: stats?.active_exams ?? 0, icon: 'document-text', color: colors.success },
    { label: 'Certificates', value: stats?.total_certificates ?? 0, icon: 'ribbon', color: colors.warning },
    { label: 'High Risk', value: stats?.high_risk_users ?? 0, icon: 'warning', color: colors.danger },
  ];

  const navLinks = [
    { label: 'Manage Users', icon: 'people', route: '/(admin)/users', color: colors.primary },
    { label: 'Manage Mentors', icon: 'person-circle', route: '/(admin)/mentors', color: colors.accentLight },
    { label: 'User Progress', icon: 'bar-chart', route: '/(admin)/progress', color: colors.success },
    { label: 'Roles', icon: 'shield', route: '/(admin)/roles', color: colors.success },
    { label: 'Skills', icon: 'flash', route: '/(admin)/skills', color: colors.warning },
    { label: 'Broadcast', icon: 'megaphone', route: '/(admin)/broadcast', color: colors.danger },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={colors.warning} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Admin Panel ⚙️</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color={colors.danger} />
          </TouchableOpacity>
        </View>

        {error ? <ErrorMessage message={error} onRetry={fetchData} /> : null}

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {statCards.map((s, i) => (
            <Card key={i} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: `${s.color}20` }]}>
                <Ionicons name={s.icon as any} size={20} color={s.color} />
              </View>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </Card>
          ))}
        </View>

        {/* Navigation */}
        <Text style={styles.sectionTitle}>Management</Text>
        {navLinks.map((n) => (
          <TouchableOpacity key={n.route} onPress={() => router.push(n.route as any)}>
            <Card style={styles.navCard}>
              <View style={[styles.navIcon, { backgroundColor: `${n.color}20` }]}>
                <Ionicons name={n.icon as any} size={22} color={n.color} />
              </View>
              <Text style={styles.navLabel}>{n.label}</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Card>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: 40, gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { ...typography.h3, marginBottom: 2 },
  email: { ...typography.small },
  logoutBtn: { padding: 8, backgroundColor: colors.card, borderRadius: radius.full },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '30%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md },
  statIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { ...typography.small, textAlign: 'center' },
  sectionTitle: { ...typography.h4, marginTop: spacing.sm },
  navCard: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  navIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  navLabel: { ...typography.body, fontWeight: '600', flex: 1 },
});
