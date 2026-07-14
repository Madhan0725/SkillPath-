import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mentorAnalytics } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Analytics {
  total_reviews: number;
  avg_score: number;
  completion_rate: number;
  risk_distribution: { LOW: number; MEDIUM: number; HIGH: number };
  top_skills: { skill: string; count: number }[];
  weekly_tasks: { day: string; count: number }[];
}

export default function AnalyticsScreen() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const res = await mentorAnalytics();
      setData(res.data);
      setError('');
    } catch {
      setError('Failed to load analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading) return <LoadingSpinner fullScreen message="Loading analytics..." />;

  const maxWeeklyCount = Math.max(...(data?.weekly_tasks?.map(w => w.count) ?? [1]));

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Analytics</Text>
        {error ? <ErrorMessage message={error} onRetry={fetchData} /> : null}

        {data && (
          <>
            {/* Summary Cards */}
            <View style={styles.summaryRow}>
              {[
                { label: 'Reviews', value: data.total_reviews, color: colors.primary, icon: 'clipboard' },
                { label: 'Avg Score', value: `${data.avg_score}%`, color: colors.success, icon: 'star' },
                { label: 'Completion', value: `${data.completion_rate}%`, color: colors.warning, icon: 'checkmark-circle' },
              ].map((s, i) => (
                <Card key={i} style={styles.summaryCard}>
                  <Ionicons name={s.icon as any} size={20} color={s.color} />
                  <Text style={[styles.summaryValue, { color: s.color }]}>{s.value}</Text>
                  <Text style={styles.summaryLabel}>{s.label}</Text>
                </Card>
              ))}
            </View>

            {/* Risk Distribution */}
            <Text style={styles.sectionTitle}>Risk Distribution</Text>
            <Card>
              {[
                { label: 'Low Risk', count: data.risk_distribution?.LOW ?? 0, color: colors.risk_low },
                { label: 'Medium Risk', count: data.risk_distribution?.MEDIUM ?? 0, color: colors.risk_medium },
                { label: 'High Risk', count: data.risk_distribution?.HIGH ?? 0, color: colors.risk_high },
              ].map((r, i) => {
                const total = (data.risk_distribution?.LOW ?? 0) + (data.risk_distribution?.MEDIUM ?? 0) + (data.risk_distribution?.HIGH ?? 0);
                const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
                return (
                  <View key={i} style={styles.riskRow}>
                    <Text style={styles.riskLabel}>{r.label}</Text>
                    <View style={styles.riskBarBg}>
                      <View style={[styles.riskBarFill, { width: `${pct}%`, backgroundColor: r.color }]} />
                    </View>
                    <Text style={[styles.riskPct, { color: r.color }]}>{r.count}</Text>
                  </View>
                );
              })}
            </Card>

            {/* Weekly Task Activity */}
            {data.weekly_tasks?.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Weekly Task Activity</Text>
                <Card style={styles.chartCard}>
                  <View style={styles.chartBars}>
                    {data.weekly_tasks.map((w, i) => (
                      <View key={i} style={styles.barCol}>
                        <View style={styles.barContainer}>
                          <View style={[styles.bar, {
                            height: `${maxWeeklyCount > 0 ? (w.count / maxWeeklyCount) * 100 : 0}%`,
                            backgroundColor: colors.primary,
                          }]} />
                        </View>
                        <Text style={styles.barLabel}>{w.day}</Text>
                        <Text style={styles.barValue}>{w.count}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              </>
            )}

            {/* Top Skills */}
            {data.top_skills?.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Top Skills</Text>
                {data.top_skills.map((s, i) => (
                  <Card key={i} style={styles.skillCard}>
                    <View style={styles.skillRow}>
                      <Text style={styles.skillRank}>#{i + 1}</Text>
                      <Text style={styles.skillName}>{s.skill}</Text>
                      <View style={styles.skillCountBadge}>
                        <Text style={styles.skillCount}>{s.count} students</Text>
                      </View>
                    </View>
                  </Card>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: 40, gap: spacing.md },
  title: { ...typography.h2 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md },
  summaryValue: { fontSize: 22, fontWeight: '700' },
  summaryLabel: { ...typography.small, textAlign: 'center' },
  sectionTitle: { ...typography.h4, marginTop: spacing.sm },
  riskRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  riskLabel: { ...typography.small, width: 80 },
  riskBarBg: { flex: 1, height: 8, backgroundColor: colors.border, borderRadius: radius.full, overflow: 'hidden' },
  riskBarFill: { height: '100%', borderRadius: radius.full },
  riskPct: { fontSize: 13, fontWeight: '700', width: 24, textAlign: 'right' },
  chartCard: { paddingBottom: spacing.sm },
  chartBars: { flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barContainer: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 4, minHeight: 4 },
  barLabel: { ...typography.small, fontSize: 10 },
  barValue: { ...typography.small, color: colors.primary, fontWeight: '600', fontSize: 10 },
  skillCard: { paddingVertical: 10 },
  skillRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skillRank: { fontSize: 16, fontWeight: '700', color: colors.accentLight, width: 28 },
  skillName: { ...typography.body, flex: 1 },
  skillCountBadge: {
    backgroundColor: 'rgba(74,144,255,0.15)', borderRadius: radius.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  skillCount: { color: colors.primary, fontSize: 12, fontWeight: '600' },
});
