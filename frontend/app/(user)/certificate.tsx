import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getCertificates } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Certificate {
  id: string;
  skill: string;
  score: number;
  issued_at: string;
  recommendation: string;
}

export default function CertificateScreen() {
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetchCerts = async () => {
    try {
      const res = await getCertificates();
      setCerts(res.data);
      setError('');
    } catch {
      setError('Could not load certificates.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchCerts(); }, []);

  if (loading) return <LoadingSpinner fullScreen message="Loading certificates..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Certificates</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{certs.length}</Text>
        </View>
      </View>

      {error ? <ErrorMessage message={error} onRetry={fetchCerts} /> : null}

      <FlatList
        data={certs}
        keyExtractor={c => c.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchCerts(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="ribbon-outline" size={64} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Certificates Yet</Text>
            <Text style={styles.emptySubtitle}>Pass an exam to earn your first certificate!</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.certCard}>
            <View style={styles.certTop}>
              <View style={styles.certIconContainer}>
                <Ionicons name="ribbon" size={32} color={colors.warning} />
              </View>
              <View style={styles.certInfo}>
                <Text style={styles.certSkill}>{item.skill}</Text>
                <Text style={styles.certDate}>Issued: {new Date(item.issued_at).toLocaleDateString()}</Text>
                <View style={styles.scoreBadge}>
                  <Ionicons name="star" size={12} color={colors.warning} />
                  <Text style={styles.scoreText}>Score: {item.score}%</Text>
                </View>
              </View>
            </View>
            {item.recommendation && (
              <View style={styles.recBox}>
                <Ionicons name="bulb" size={14} color={colors.primary} />
                <Text style={styles.recText}>{item.recommendation}</Text>
              </View>
            )}
          </Card>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: spacing.md, paddingTop: spacing.lg,
  },
  title: { ...typography.h2 },
  badge: {
    backgroundColor: colors.warning, borderRadius: radius.full,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  badgeText: { color: colors.black, fontSize: 12, fontWeight: '700' },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  certCard: { gap: 12 },
  certTop: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  certIconContainer: {
    width: 56, height: 56, borderRadius: radius.md,
    backgroundColor: 'rgba(245,158,11,0.15)', alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)',
  },
  certInfo: { flex: 1, gap: 4 },
  certSkill: { ...typography.h4 },
  certDate: { ...typography.small },
  scoreBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  scoreText: { color: colors.warning, fontSize: 13, fontWeight: '600' },
  recBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: 'rgba(74,144,255,0.08)', borderRadius: radius.md,
    padding: 10, borderWidth: 1, borderColor: 'rgba(74,144,255,0.2)',
  },
  recText: { ...typography.small, color: colors.textSecondary, flex: 1, lineHeight: 18 },
  empty: { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyTitle: { ...typography.h3 },
  emptySubtitle: { ...typography.bodySecondary, textAlign: 'center' },
});
