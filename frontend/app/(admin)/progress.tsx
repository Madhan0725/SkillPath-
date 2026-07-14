import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAdminUserProgress } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface UserProgress {
  email: string;
  role: string;
  completedSkills: number;
  totalSkills: number;
  readiness: number;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  risk: 'LOW' | 'MEDIUM' | 'HIGH';
}

const LEVEL_COLOR: Record<string, string> = {
  Beginner: '#3B82F6',
  Intermediate: '#F59E0B',
  Advanced: '#10B981',
};

const RISK_COLOR: Record<string, string> = {
  LOW: '#10B981',
  MEDIUM: '#F59E0B',
  HIGH: '#EF4444',
};

export default function AdminProgressScreen() {
  const [users, setUsers] = useState<UserProgress[]>([]);
  const [filtered, setFiltered] = useState<UserProgress[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [sortBy, setSortBy] = useState<'readiness' | 'risk'>('readiness');

  const fetchData = async () => {
    try {
      const res = await getAdminUserProgress();
      const raw = res.data;
      const list: UserProgress[] = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.users)
          ? raw.users
          : [];
      setUsers(list);
      applyFilter(list, search, sortBy);
      setError('');
    } catch {
      setError('Failed to load user progress.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const applyFilter = (list: UserProgress[], q: string, sort: typeof sortBy) => {
    let data = [...list];
    if (q.trim()) {
      const lq = q.toLowerCase();
      data = data.filter(u =>
        u.email.toLowerCase().includes(lq) ||
        u.role.toLowerCase().includes(lq) ||
        u.level.toLowerCase().includes(lq)
      );
    }
    if (sort === 'readiness') {
      data.sort((a, b) => b.readiness - a.readiness);
    } else {
      const riskOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
      data.sort((a, b) => (riskOrder[a.risk] ?? 1) - (riskOrder[b.risk] ?? 1));
    }
    setFiltered(data);
  };

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    applyFilter(users, search, sortBy);
  }, [search, sortBy, users]);

  const avgReadiness = users.length
    ? Math.round(users.reduce((s, u) => s + u.readiness, 0) / users.length)
    : 0;
  const highRiskCount = users.filter(u => u.risk === 'HIGH').length;
  const advancedCount = users.filter(u => u.level === 'Advanced').length;

  if (loading) return <LoadingSpinner fullScreen message="Loading progress..." />;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>User Progress</Text>
          <Text style={styles.subtitle}>{users.length} learners tracked</Text>
        </View>
        <Ionicons name="bar-chart" size={28} color={colors.success} />
      </View>

      {/* Summary Stat Row */}
      <View style={styles.statRow}>
        <View style={[styles.statBox, { borderColor: colors.primary }]}>
          <Text style={[styles.statNum, { color: colors.primary }]}>{avgReadiness}%</Text>
          <Text style={styles.statLbl}>Avg Readiness</Text>
        </View>
        <View style={[styles.statBox, { borderColor: colors.danger }]}>
          <Text style={[styles.statNum, { color: colors.danger }]}>{highRiskCount}</Text>
          <Text style={styles.statLbl}>High Risk</Text>
        </View>
        <View style={[styles.statBox, { borderColor: colors.success }]}>
          <Text style={[styles.statNum, { color: colors.success }]}>{advancedCount}</Text>
          <Text style={styles.statLbl}>Advanced</Text>
        </View>
      </View>

      {/* Search + Sort */}
      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search email, role, level..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Sort:</Text>
          {(['readiness', 'risk'] as const).map(opt => (
            <TouchableOpacity
              key={opt}
              style={[styles.sortBtn, sortBy === opt && styles.sortBtnActive]}
              onPress={() => setSortBy(opt)}
            >
              <Text style={[styles.sortBtnText, sortBy === opt && styles.sortBtnTextActive]}>
                {opt.charAt(0).toUpperCase() + opt.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {error ? <ErrorMessage message={error} onRetry={fetchData} /> : null}

      <FlatList
        data={filtered}
        keyExtractor={u => u.email}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchData(); }}
            tintColor={colors.success}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No users with roadmaps yet</Text>
          </View>
        }
        renderItem={({ item }) => {
          const levelColor = LEVEL_COLOR[item.level] ?? colors.primary;
          const riskColor = RISK_COLOR[item.risk] ?? colors.textMuted;
          const pct = Math.min(100, Math.max(0, item.readiness));

          return (
            <Card style={styles.card}>
              {/* Top row: email + badges */}
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.email[0].toUpperCase()}</Text>
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardEmail} numberOfLines={1}>{item.email}</Text>
                  <Text style={styles.cardRole}>{item.role || 'No role set'}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: `${riskColor}20`, borderColor: riskColor }]}>
                  <Text style={[styles.badgeText, { color: riskColor }]}>{item.risk}</Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.progressWrap}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${pct}%`, backgroundColor: pct >= 70 ? colors.success : pct >= 30 ? colors.warning : colors.primary },
                    ]}
                  />
                </View>
                <Text style={styles.pctText}>{pct}%</Text>
              </View>

              {/* Bottom row: skills + level */}
              <View style={styles.cardBottom}>
                <View style={styles.skillsInfo}>
                  <Ionicons name="layers-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.skillsText}>
                    {item.completedSkills}/{item.totalSkills} skills
                  </Text>
                </View>
                <View style={[styles.levelBadge, { backgroundColor: `${levelColor}20`, borderColor: levelColor }]}>
                  <Text style={[styles.levelText, { color: levelColor }]}>{item.level}</Text>
                </View>
              </View>
            </Card>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    padding: spacing.md, paddingTop: spacing.lg,
  },
  title: { ...typography.h2 },
  subtitle: { ...typography.small, marginTop: 2 },

  statRow: {
    flexDirection: 'row', gap: 10,
    marginHorizontal: spacing.md, marginBottom: spacing.sm,
  },
  statBox: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1,
  },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLbl: { ...typography.small, marginTop: 2, textAlign: 'center' },

  controls: { marginHorizontal: spacing.md, marginBottom: spacing.sm, gap: 8 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sortLabel: { ...typography.small },
  sortBtn: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  sortBtnActive: { backgroundColor: colors.success, borderColor: colors.success },
  sortBtnText: { fontSize: 12, color: colors.textSecondary },
  sortBtnTextActive: { color: colors.white, fontWeight: '700' },

  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  card: { gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  cardInfo: { flex: 1 },
  cardEmail: { ...typography.body, fontWeight: '600' },
  cardRole: { ...typography.small, color: colors.accentLight, marginTop: 1, textTransform: 'capitalize' },
  badge: {
    paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: radius.full, borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: {
    flex: 1, height: 8, backgroundColor: colors.border,
    borderRadius: radius.full, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: radius.full },
  pctText: { ...typography.small, fontWeight: '700', width: 36, textAlign: 'right' },
  cardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skillsInfo: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  skillsText: { ...typography.small },
  levelBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  levelText: { fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { ...typography.h4, color: colors.textSecondary },
});
