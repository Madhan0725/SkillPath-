import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Modal, RefreshControl, Platform} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getRoadmap, generateLearning } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';

interface RoadmapNode { skill: string; status: 'completed' | 'in_progress' | 'pending'; order: number; }
interface RoadmapData { skill: string; progress: number; days_remaining: number; nodes: RoadmapNode[]; }

export default function RoadmapScreen() {
  const { user } = useAuth();
  const [roadmap, setRoadmap] = useState<RoadmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [role, setRole] = useState('');
  const [creating, setCreating] = useState(false);

  const fetch = async () => {
    try {
      const res = await getRoadmap();
      if (res.data.error) {
        setRoadmap(null);
      } else {
        setRoadmap(res.data);
      }
      setError('');
    } catch {
      setError("Couldn't load roadmap.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetch(); }, []);

  const handleCreate = async () => {
    if (!role.trim()) return;
    setCreating(true);
    try {
      await generateLearning({ email: user?.email || '', role: role.trim() });
      setShowModal(false);
      setRole('');
      setLoading(true);
      fetch();
    } catch { } finally {
      setCreating(false);
    }
  };

  const nodeColor = (status: string) =>
    status === 'completed' ? colors.success : status === 'in_progress' ? colors.primary : colors.border;

  if (loading) return <LoadingSpinner fullScreen message="Loading roadmap..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>My Roadmap</Text>
        <TouchableOpacity style={styles.createBtn} onPress={() => setShowModal(true)}>
          <Ionicons name="add" size={20} color={colors.white} />
          <Text style={styles.createBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch(); }} tintColor={colors.primary} />}
      >
        {error ? <ErrorMessage message={error} onRetry={fetch} /> : null}

        {roadmap ? (
          <>
            <Card style={styles.summaryCard}>
              <Text style={styles.roadmapSkill}>{roadmap.skill}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{roadmap.progress}% complete</Text>
                <Text style={styles.metaText}>{roadmap.days_remaining} days left</Text>
              </View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${roadmap.progress}%` }]} />
              </View>
            </Card>

            <Text style={styles.sectionTitle}>Skill Path</Text>
            <View style={styles.timeline}>
              {(roadmap.nodes || []).map((node, index) => (
                <View key={index} style={styles.timelineItem}>
                  <View style={styles.timelineLeft}>
                    <View style={[styles.dot, { backgroundColor: nodeColor(node?.status || 'pending') }]}>
                      {node?.status === 'completed' && <Ionicons name="checkmark" size={12} color={colors.white} />}
                      {node?.status === 'in_progress' && <Ionicons name="play" size={10} color={colors.white} />}
                    </View>
                    {index < (roadmap.nodes?.length || 0) - 1 && (
                      <View style={[styles.line, { backgroundColor: nodeColor(node?.status || 'pending') }]} />
                    )}
                  </View>
                  <Card style={[styles.nodeCard, node?.status === 'in_progress' && styles.nodeCardActive]}>
                    <View style={styles.nodeHeader}>
                      <Text style={styles.nodeTitle}>{node?.skill || 'Unknown'}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: `${nodeColor(node?.status || 'pending')}22`, borderColor: nodeColor(node?.status || 'pending') }]}>
                        <Text style={[styles.statusText, { color: nodeColor(node?.status || 'pending') }]}>
                          {(node?.status || 'pending').replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </Card>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.empty}>
            <Ionicons name="map-outline" size={64} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Roadmap Yet</Text>
            <Text style={styles.emptySubtitle}>Create a skill roadmap to start learning</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => setShowModal(true)}>
              <Text style={styles.emptyBtnText}>Create Roadmap</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Create Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Roadmap</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Target Role</Text>
              <TextInput style={styles.input} placeholder="e.g. Python Developer, Data Scientist..."
                placeholderTextColor={colors.textMuted} value={role} onChangeText={setRole}
                autoCapitalize="words" />
            </View>

            <TouchableOpacity style={[styles.createModalBtn, creating && styles.btnDisabled]}
              onPress={handleCreate} disabled={creating}>
              <Text style={styles.createModalBtnText}>{creating ? 'Creating...' : 'Create Roadmap'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, paddingTop: spacing.lg },
  title: { ...typography.h2 },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8,
  },
  createBtnText: { color: colors.white, fontSize: 14, fontWeight: '600' },
  container: { padding: spacing.md, paddingBottom: 40 },
  summaryCard: { marginBottom: spacing.lg },
  roadmapSkill: { ...typography.h3, marginBottom: 8 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  metaText: { ...typography.small },
  progressBar: { height: 8, backgroundColor: colors.border, borderRadius: radius.full, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: radius.full },
  sectionTitle: { ...typography.h4, marginBottom: spacing.md },
  timeline: { gap: 0 },
  timelineItem: { flexDirection: 'row', gap: 12 },
  timelineLeft: { alignItems: 'center', width: 24 },
  dot: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', zIndex: 1,
  },
  line: { flex: 1, width: 2, marginTop: 4, marginBottom: -4 },
  nodeCard: { flex: 1, marginBottom: 12, paddingVertical: 12 },
  nodeCardActive: { borderColor: colors.primary, borderWidth: 1.5 },
  nodeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nodeTitle: { ...typography.body, fontWeight: '600', flex: 1 },
  statusBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full,
    borderWidth: 1,
  },
  statusText: { fontSize: 10, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyTitle: { ...typography.h3 },
  emptySubtitle: { ...typography.bodySecondary, textAlign: 'center' },
  emptyBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingHorizontal: spacing.xl, paddingVertical: 14, marginTop: spacing.sm,
  },
  emptyBtnText: { ...typography.button },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: spacing.lg, paddingBottom: Platform.OS === 'ios' ? 40 : spacing.lg, gap: spacing.md,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { ...typography.h3 },
  inputGroup: { gap: 6 },
  label: { ...typography.label },
  input: {
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12, color: colors.text, fontSize: 15,
  },
  createModalBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  createModalBtnText: { ...typography.button },
});
