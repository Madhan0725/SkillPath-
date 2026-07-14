import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { mentorDashboard, getNotifications } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface DashboardData {
  total_students: number;
  active_students: number;
  pending_reviews: number;
  avg_progress: number;
  recent_activity: { student: string; action: string; time: string }[];
}

export default function MentorDashboard() {
  const { user, logout } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [unreadCount, setUnreadCount] = useState(0);

  const fetchData = async () => {
    try {
      const [res, notifRes] = await Promise.all([
        mentorDashboard(), getNotifications()
      ]);
      setData(res.data);
      if (Array.isArray(notifRes.data)) {
        setUnreadCount(notifRes.data.filter((n: any) => !n.read).length);
      }
      setError('');
    } catch {
      setError('Failed to load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <LoadingSpinner fullScreen message="Loading mentor dashboard..." />;

  const stats = [
    { label: 'Total Students', value: data?.total_students ?? 0, icon: 'people', color: colors.primary },
    { label: 'Active', value: data?.active_students ?? 0, icon: 'pulse', color: colors.success },
    { label: 'Pending Reviews', value: data?.pending_reviews ?? 0, icon: 'clipboard', color: colors.warning },
    { label: 'Avg Progress', value: `${data?.avg_progress ?? 0}%`, icon: 'trending-up', color: colors.accentLight },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={colors.accentLight} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Mentor Portal 🎓</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => router.push('/(mentor)/notifications')} style={styles.actionIconButton}>
              <View>
                <Ionicons name="notifications" size={22} color={colors.textSecondary} />
                {unreadCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={logout} style={styles.actionIconButton}>
              <Ionicons name="log-out-outline" size={22} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>

        {error ? <ErrorMessage message={error} onRetry={fetchData} /> : null}

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {stats.map((s, i) => (
            <Card key={i} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: `${s.color}20` }]}>
                <Ionicons name={s.icon as any} size={22} color={s.color} />
              </View>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </Card>
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          {[
            { label: 'Students', icon: 'people', route: '/(mentor)/students' },
            { label: 'Analytics', icon: 'stats-chart', route: '/(mentor)/analytics' },
            { label: 'Reviews', icon: 'clipboard', route: '/(mentor)/review' },
            { label: 'Profile', icon: 'person', route: '/mentor/profile-setup' }
          ].map((a) => (
            <TouchableOpacity key={a.route} style={styles.actionBtn}
              onPress={() => router.push(a.route as any)}>
              <Ionicons name={a.icon as any} size={22} color={colors.accentLight} />
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Activity */}
        {data?.recent_activity && data.recent_activity.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {data.recent_activity.map((act, i) => (
              <Card key={i} style={styles.activityCard}>
                <View style={styles.activityRow}>
                  <View style={styles.activityDot} />
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityStudent}>{act.student}</Text>
                    <Text style={styles.activityAction}>{act.action}</Text>
                  </View>
                  <Text style={styles.activityTime}>{act.time}</Text>
                </View>
              </Card>
            ))}
          </>
        )}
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
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCard: { width: '46%', alignItems: 'center', gap: 8, paddingVertical: spacing.md },
  statIcon: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 26, fontWeight: '700' },
  statLabel: { ...typography.small, textAlign: 'center' },
  sectionTitle: { ...typography.h4, marginTop: spacing.sm },
  actionsRow: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius.lg,
    padding: spacing.md, alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: colors.border,
  },
  actionLabel: { fontSize: 13, fontWeight: '500', color: colors.text },
  activityCard: { paddingVertical: 10 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  activityDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accentLight },
  activityInfo: { flex: 1 },
  activityStudent: { ...typography.body, fontWeight: '600' },
  activityAction: { ...typography.small },
  activityTime: { ...typography.small },
  actionIconButton: { padding: 8, backgroundColor: colors.card, borderRadius: radius.full },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: colors.danger,
    borderRadius: 10,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.card,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: 'bold',
    paddingHorizontal: 2,
  },
});
