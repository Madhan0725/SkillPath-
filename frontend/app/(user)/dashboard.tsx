import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getTaskStatus, getRisk, getRoadmap, getNotifications } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface TaskStatus { completed: number; total: number; pending: number; }
interface RiskData { level: string; score: number; message: string; }
interface RoadmapData { skill: string; progress: number; days_remaining: number; }

export default function UserDashboard() {
  const { user, logout } = useAuth();
  const [taskStatus, setTaskStatus] = useState<TaskStatus | null>(null);
  const [risk, setRisk] = useState<RiskData | null>(null);
  const [roadmap, setRoadmap] = useState<RoadmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const [unreadCount, setUnreadCount] = useState(0);

  const fetchData = async () => {
    try {
      const [taskRes, riskRes, roadRes, notifRes] = await Promise.all([
        getTaskStatus(), getRisk(), getRoadmap(), getNotifications()
      ]);
      setTaskStatus(taskRes.data);
      setRisk(riskRes.data);
      setRoadmap(roadRes.data);
      if (Array.isArray(notifRes.data)) {
        setUnreadCount(notifRes.data.filter((n: any) => !n.read).length);
      }
      setError('');
    } catch {
      setError('Failed to load dashboard. Pull to refresh.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const riskColor = risk?.level === 'LOW' ? colors.risk_low
    : risk?.level === 'HIGH' ? colors.risk_high : colors.risk_medium;

  if (loading) return <LoadingSpinner fullScreen message="Loading dashboard..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Good day 👋</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => {
                const r = user?.role || 'user';
                if (r === 'mentor') {
                  router.push('/mentor/profile-setup' as any);
                } else {
                  router.push('/user/profile-setup' as any);
                }
              }}
              style={styles.iconBtn}
            >
              <Ionicons name="person-circle-outline" size={22} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(user)/notifications')} style={styles.iconBtn}>
              <View>
                <Ionicons name="notifications" size={22} color={colors.textSecondary} />
                {unreadCount > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={logout} style={styles.iconBtn}>
              <Ionicons name="log-out-outline" size={22} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>

        {error ? <ErrorMessage message={error} onRetry={fetchData} /> : null}

        {/* Task Progress */}
        {taskStatus && (
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text style={styles.cardTitle}>Today's Progress</Text>
            </View>
            <View style={styles.progressRow}>
              <Text style={styles.progressNum}>{taskStatus.completed ?? 0}</Text>
              <Text style={styles.progressSep}>/</Text>
              <Text style={styles.progressTotal}>{taskStatus.total ?? 0}</Text>
              <Text style={styles.progressLabel}>tasks done</Text>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, {
                width: `${(taskStatus.total ?? 0) > 0 ? ((taskStatus.completed ?? 0) / (taskStatus.total ?? 1)) * 100 : 0}%`,
              }]} />
            </View>
            <TouchableOpacity style={styles.cardLink} onPress={() => router.push('/(user)/tasks')}>
              <Text style={styles.cardLinkText}>View all tasks →</Text>
            </TouchableOpacity>
          </Card>
        )}

        {/* Risk Card */}
        {risk && (
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="warning" size={20} color={riskColor} />
              <Text style={styles.cardTitle}>Risk Assessment</Text>
            </View>
            <View style={styles.riskRow}>
              <View style={[styles.riskBadge, { backgroundColor: `${riskColor}22`, borderColor: riskColor }]}>
                <Text style={[styles.riskLevel, { color: riskColor }]}>{risk.level}</Text>
              </View>
              <Text style={styles.riskScore}>Score: {risk.score}/100</Text>
            </View>
            <Text style={styles.riskMessage}>{risk.message}</Text>
            <TouchableOpacity style={styles.cardLink} onPress={() => router.push('/(user)/risk')}>
              <Text style={styles.cardLinkText}>View details →</Text>
            </TouchableOpacity>
          </Card>
        )}

        {/* Roadmap Card */}
        {roadmap && (
          <Card style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="map" size={20} color={colors.accentLight} />
              <Text style={styles.cardTitle}>Current Roadmap</Text>
            </View>
            <Text style={styles.roadmapSkill}>{roadmap.skill || 'No skill selected'}</Text>
            <View style={styles.roadmapMeta}>
              <Text style={styles.roadmapMetaText}>{roadmap.progress ?? 0}% complete</Text>
              <Text style={styles.roadmapMetaText}>{roadmap.days_remaining ?? 0}d remaining</Text>
            </View>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, {
                width: `${roadmap.progress ?? 0}%`,
                backgroundColor: colors.accentLight,
              }]} />
            </View>
            <TouchableOpacity style={styles.cardLink} onPress={() => router.push('/(user)/roadmap')}>
              <Text style={styles.cardLinkText}>View roadmap →</Text>
            </TouchableOpacity>
          </Card>
        )}

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsGrid}>
          {[
            { icon: 'document-text', label: 'Take Exam', route: '/(user)/exam', color: colors.primary },
            { icon: 'chatbubbles', label: 'Chat', route: '/(user)/chat', color: colors.success },
            { icon: 'ribbon', label: 'Certificates', route: '/(user)/certificate', color: colors.warning },
          ].map((action) => (
            <TouchableOpacity
              key={action.route}
              style={styles.actionBtn}
              onPress={() => router.push(action.route as any)}
            >
              <Ionicons name={action.icon as any} size={28} color={action.color} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  container: { padding: spacing.md, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  greeting: { ...typography.h3, marginBottom: 2 },
  email: { ...typography.small },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: { padding: 8, backgroundColor: colors.card, borderRadius: radius.full },
  card: { marginBottom: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
  cardTitle: { ...typography.h4 },
  progressRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 10 },
  progressNum: { fontSize: 32, fontWeight: '700', color: colors.primary },
  progressSep: { fontSize: 24, color: colors.textMuted },
  progressTotal: { fontSize: 20, color: colors.textSecondary },
  progressLabel: { ...typography.small, marginLeft: 4 },
  progressBar: {
    height: 6, backgroundColor: colors.border, borderRadius: radius.full,
    overflow: 'hidden', marginBottom: spacing.sm,
  },
  progressFill: {
    height: '100%', backgroundColor: colors.primary, borderRadius: radius.full,
  },
  cardLink: { alignSelf: 'flex-end' },
  cardLinkText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  riskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.sm },
  riskBadge: {
    paddingHorizontal: 16, paddingVertical: 6, borderRadius: radius.full,
    borderWidth: 1,
  },
  riskLevel: { fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  riskScore: { ...typography.bodySecondary },
  riskMessage: { ...typography.small, lineHeight: 18, marginBottom: spacing.sm },
  roadmapSkill: { ...typography.h3, marginBottom: 6 },
  roadmapMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  roadmapMetaText: { ...typography.small },
  sectionTitle: { ...typography.h4, marginBottom: spacing.md, marginTop: spacing.sm },
  actionsGrid: { flexDirection: 'row', gap: 12 },
  actionBtn: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius.lg,
    padding: spacing.md, alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: colors.border,
  },
  actionLabel: { ...typography.small, fontSize: 13, fontWeight: '500', color: colors.text },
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
