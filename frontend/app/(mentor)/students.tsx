import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, TextInput
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { mentorStudents, getMentorStudentProgress } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Student {
  id: string;
  name: string;
  email: string;
  role?: string;
  skill: string;
  progress: number;
  risk: 'LOW' | 'MEDIUM' | 'HIGH';
  tasks_done: number;
  tasks_total: number;
  level?: string;
  examAvgScore?: number;
}

export default function StudentsScreen() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [filtered, setFiltered] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchStudents = async () => {
    try {
      let list: Student[] = [];
      try {
        const res = await getMentorStudentProgress();
        const raw = res.data;
        const enriched = Array.isArray(raw) ? raw : (raw?.students ?? []);
        list = enriched.map((s: any) => ({
          id: s.email,
          name: s.name ?? s.email.split('@')[0],
          email: s.email,
          role: s.role,
          skill: s.role ?? 'No Role',
          progress: s.readiness ?? 0,
          risk: s.risk ?? 'LOW',
          tasks_done: s.completedSkills ?? 0,
          tasks_total: s.totalSkills ?? 0,
          level: s.level ?? 'Beginner',
          examAvgScore: s.examAvgScore ?? 0,
        }));
      } catch {
        const res2 = await mentorStudents();
        const raw2 = res2.data;
        list = Array.isArray(raw2) ? raw2 : (raw2?.students ?? []);
        list = list.map((s: any) => ({ ...s, id: s.id ?? s.email }));
      }
      setStudents(list);
      setFiltered(list);
      setError('');
    } catch {
      setError("Couldn't load students.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchStudents(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    const arr = Array.isArray(students) ? students : [];
    setFiltered(arr.filter(s =>
      s.name?.toLowerCase().includes(q) ||
      s.email?.toLowerCase().includes(q) ||
      s.skill?.toLowerCase().includes(q)
    ));
  }, [search, students]);

  const riskColor = (r: string) =>
    r === 'LOW' ? colors.risk_low : r === 'HIGH' ? colors.risk_high : colors.risk_medium;

  if (loading) return <LoadingSpinner fullScreen message="Loading students..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Students</Text>
        <Text style={styles.count}>{filtered.length} total</Text>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textMuted} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, skill..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {error ? <ErrorMessage message={error} onRetry={fetchStudents} /> : null}

      <FlatList
        data={filtered}
        keyExtractor={s => s.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStudents(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No students found</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.studentCard}>
            <View style={styles.studentTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(item.name?.[0] ?? '?').toUpperCase()}</Text>
              </View>
              <View style={styles.studentInfo}>
                <Text style={styles.studentName}>{item.name}</Text>
                <Text style={styles.studentEmail}>{item.email}</Text>
              </View>
              <View style={[styles.riskBadge, { backgroundColor: `${riskColor(item.risk)}20`, borderColor: riskColor(item.risk) }]}>
                <Text style={[styles.riskText, { color: riskColor(item.risk) }]}>{item.risk}</Text>
              </View>
            </View>

            <View style={styles.skillRow}>
              <Ionicons name="flash" size={14} color={colors.accentLight} />
              <Text style={styles.skillText}>{item.role ?? item.skill}</Text>
              <Text style={styles.taskText}>{item.tasks_done}/{item.tasks_total} skills</Text>
            </View>

            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${Math.min(100, item.progress)}%` }]} />
            </View>

            {/* Level + Exam score row */}
            {(item.level || item.examAvgScore !== undefined) && (
              <View style={styles.metaRow}>
                {item.level && (
                  <View style={[styles.levelBadge, {
                    backgroundColor: item.level === 'Advanced' ? 'rgba(16,185,129,0.15)' :
                      item.level === 'Intermediate' ? 'rgba(245,158,11,0.15)' : 'rgba(59,130,246,0.15)',
                    borderColor: item.level === 'Advanced' ? '#10B981' :
                      item.level === 'Intermediate' ? '#F59E0B' : '#3B82F6',
                  }]}>
                    <Ionicons
                      name={item.level === 'Advanced' ? 'trophy' : item.level === 'Intermediate' ? 'trending-up' : 'school'}
                      size={11}
                      color={item.level === 'Advanced' ? '#10B981' : item.level === 'Intermediate' ? '#F59E0B' : '#3B82F6'}
                    />
                    <Text style={[styles.levelText, {
                      color: item.level === 'Advanced' ? '#10B981' : item.level === 'Intermediate' ? '#F59E0B' : '#3B82F6',
                    }]}>{item.level}</Text>
                  </View>
                )}
                {typeof item.examAvgScore === 'number' && (
                  <Text style={styles.examScore}>Exam avg: {item.examAvgScore}%</Text>
                )}
              </View>
            )}

            <View style={styles.actionRow}>
              <Text style={styles.progressLabel}>{item.progress}% complete</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={styles.btnAction}
                  onPress={() => router.push({ pathname: '/(mentor)/chat', params: { openStudentId: item.email } })}
                >
                  <Ionicons name="chatbubbles" size={14} color={colors.white} />
                  <Text style={styles.btnText}>Message</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: spacing.md, paddingTop: spacing.lg,
  },
  title: { ...typography.h2 },
  count: { ...typography.small, color: colors.primary, fontWeight: '600' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: spacing.md, marginBottom: spacing.sm,
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10,
  },
  searchIcon: {},
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  studentCard: { gap: 10 },
  studentTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '700' },
  studentInfo: { flex: 1 },
  studentName: { ...typography.h4 },
  studentEmail: { ...typography.small },
  riskBadge: {
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1,
  },
  riskText: { fontSize: 10, fontWeight: '700' },
  skillRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skillText: { ...typography.small, color: colors.accentLight, fontWeight: '600', flex: 1 },
  taskText: { ...typography.small },
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  btnAction: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full,
  },
  btnText: { color: colors.white, fontSize: 12, fontWeight: '600' },
  progressBar: { height: 6, backgroundColor: colors.border, borderRadius: radius.full, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accentLight, borderRadius: radius.full },
  progressLabel: { ...typography.small, textAlign: 'right' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  levelBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.full, borderWidth: 1,
  },
  levelText: { fontSize: 11, fontWeight: '700' },
  examScore: { ...typography.small, color: colors.textSecondary },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { ...typography.bodySecondary },
});
