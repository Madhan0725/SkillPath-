import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl} from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { getRisk } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface RiskData {
  level: 'LOW' | 'MEDIUM' | 'HIGH';
  score: number;
  message: string;
  factors: { name: string; impact: 'positive' | 'negative' | 'neutral'; description: string }[];
  recommendations: string[];
}

export default function RiskScreen() {
  const [risk, setRisk] = useState<RiskData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const scoreAnim = useSharedValue(0);

  const fetchRisk = async () => {
    try {
      const res = await getRisk();
      setRisk(res.data);
      scoreAnim.value = withSpring(res.data.score, { damping: 12 });
      setError('');
    } catch {
      setError('Could not load risk data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchRisk(); }, []);

  if (loading) return <LoadingSpinner fullScreen message="Analyzing risk..." />;

  const riskColor = risk?.level === 'LOW' ? colors.risk_low
    : risk?.level === 'HIGH' ? colors.risk_high : colors.risk_medium;

  const gaugeStyle = useAnimatedStyle(() => ({
    width: `${Math.min(scoreAnim.value, 100)}%`,
  }));

  const impactIcon = (impact: string) =>
    impact === 'positive' ? 'trending-up' : impact === 'negative' ? 'trending-down' : 'remove';
  const impactColor = (impact: string) =>
    impact === 'positive' ? colors.success : impact === 'negative' ? colors.danger : colors.textMuted;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchRisk(); }} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Risk Analysis</Text>
        {error ? <ErrorMessage message={error} onRetry={fetchRisk} /> : null}

        {risk && (
          <>
            {/* Score Card */}
            <Card style={styles.scoreCard}>
              <View style={styles.scoreHeader}>
                <View style={[styles.levelBadge, { backgroundColor: `${riskColor}20`, borderColor: riskColor }]}>
                  <Text style={[styles.levelText, { color: riskColor }]}>{risk.level} RISK</Text>
                </View>
                <Text style={[styles.scoreNum, { color: riskColor }]}>{risk.score}<Text style={styles.scoreMax}>/100</Text></Text>
              </View>
              <Text style={styles.scoreMsg}>{risk.message}</Text>
              <View style={styles.gauge}>
                <Animated.View style={[styles.gaugeFill, { backgroundColor: riskColor }, gaugeStyle]} />
              </View>
            </Card>

            {/* Factors */}
            {risk.factors?.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Risk Factors</Text>
                {risk.factors.map((f, i) => (
                  <Card key={i} style={styles.factorCard}>
                    <View style={styles.factorHeader}>
                      <Ionicons name={impactIcon(f.impact) as any} size={18} color={impactColor(f.impact)} />
                      <Text style={styles.factorName}>{f.name}</Text>
                    </View>
                    <Text style={styles.factorDesc}>{f.description}</Text>
                  </Card>
                ))}
              </>
            )}

            {/* Recommendations */}
            {risk.recommendations?.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Recommendations</Text>
                <Card>
                  {risk.recommendations.map((rec, i) => (
                    <View key={i} style={styles.recItem}>
                      <View style={styles.recDot} />
                      <Text style={styles.recText}>{rec}</Text>
                    </View>
                  ))}
                </Card>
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
  scoreCard: {},
  scoreHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  levelBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.full, borderWidth: 1 },
  levelText: { fontSize: 13, fontWeight: '700', letterSpacing: 1 },
  scoreNum: { fontSize: 36, fontWeight: '700' },
  scoreMax: { fontSize: 18, color: colors.textMuted },
  scoreMsg: { ...typography.bodySecondary, marginBottom: spacing.md, lineHeight: 20 },
  gauge: { height: 10, backgroundColor: colors.border, borderRadius: radius.full, overflow: 'hidden' },
  gaugeFill: { height: '100%', borderRadius: radius.full },
  sectionTitle: { ...typography.h4, marginTop: spacing.sm },
  factorCard: { gap: 6 },
  factorHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  factorName: { ...typography.h4 },
  factorDesc: { ...typography.bodySecondary, lineHeight: 18 },
  recItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  recDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginTop: 6 },
  recText: { ...typography.body, flex: 1, lineHeight: 20 },
});
