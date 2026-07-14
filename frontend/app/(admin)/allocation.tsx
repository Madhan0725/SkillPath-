import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, TextInput, ScrollView, Modal} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getAllocations, assignMentor, removeMentorAllocation } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Assignment {
  user_email: string;
  mentor_email: string;
  assigned_at: number;
}

interface Mentor {
  id: string;
  name: string;
  email: string;
}

export default function AllocationScreen() {
  const { user } = useAuth();
  const adminEmail = user?.email ?? '';

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [mentors, setMentors]         = useState<Mentor[]>([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);

  // "Assign" modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [userEmailInput, setUserEmailInput]   = useState('');
  const [selectedMentor, setSelectedMentor]   = useState<Mentor | null>(null);
  const [assigning, setAssigning]             = useState(false);

  const fetchData = async () => {
    try {
      const res = await getAllocations();
      const raw = res.data;
      setAssignments(Array.isArray(raw?.assignments) ? raw.assignments : []);
      setMentors(Array.isArray(raw?.mentors) ? raw.mentors : []);
    } catch { } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleAssign = async () => {
    if (!userEmailInput.trim()) { Alert.alert('Required', 'Enter the user email.'); return; }
    if (!selectedMentor) { Alert.alert('Required', 'Select a mentor.'); return; }
    setAssigning(true);
    try {
      await assignMentor({
        mentor_email: selectedMentor.email,
        user_email: userEmailInput.trim().toLowerCase(),
        admin_email: adminEmail,
      });
      Alert.alert('✅ Done', `${selectedMentor.name} assigned to ${userEmailInput.trim()}`);
      setModalVisible(false);
      setUserEmailInput('');
      setSelectedMentor(null);
      fetchData();
    } catch {
      Alert.alert('Error', 'Could not assign mentor.');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = (a: Assignment) => {
    Alert.alert(
      'Remove Allocation',
      `Remove ${a.mentor_email} from ${a.user_email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove', style: 'destructive',
          onPress: async () => {
            try {
              await removeMentorAllocation({ user_email: a.user_email, admin_email: adminEmail });
              setAssignments(prev => prev.filter(x => x.user_email !== a.user_email));
            } catch { Alert.alert('Error', 'Could not remove allocation.'); }
          },
        },
      ],
    );
  };

  if (loading) return <LoadingSpinner fullScreen message="Loading allocations..." />;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Mentor Allocations</Text>
          <Text style={styles.subtitle}>{assignments.length} active assignment{assignments.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity style={styles.assignBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={20} color={colors.white} />
          <Text style={styles.assignBtnText}>Assign</Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      <FlatList
        data={assignments}
        keyExtractor={a => a.user_email}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="git-branch-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No allocations yet</Text>
            <Text style={styles.emptyHint}>Tap "Assign" to assign a mentor to a user</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.card}>
            <View style={styles.row}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(item.user_email || '?')[0].toUpperCase()}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.userEmail}>{item.user_email || 'No Email'}</Text>
                <View style={styles.mentorRow}>
                  <Ionicons name="person-circle" size={14} color={colors.primary} />
                  <Text style={styles.mentorEmail}>{item.mentor_email}</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemove(item)}>
                <Ionicons name="close-circle" size={22} color={colors.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        )}
      />

      {/* Assign Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Mentor</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>User Email</Text>
            <TextInput
              style={styles.input}
              placeholder="user@example.com"
              placeholderTextColor={colors.textMuted}
              value={userEmailInput}
              onChangeText={setUserEmailInput}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Text style={styles.label}>Select Mentor</Text>
            <ScrollView style={styles.mentorList} nestedScrollEnabled>
              {mentors.length === 0 && (
                <Text style={styles.noMentors}>No approved mentors found</Text>
              )}
              {mentors.map(m => (
                <TouchableOpacity
                  key={m.email}
                  style={[styles.mentorItem, selectedMentor?.email === m.email && styles.mentorItemActive]}
                  onPress={() => setSelectedMentor(m)}
                >
                  <View style={styles.mentorAvatar}>
                    <Text style={styles.mentorAvatarText}>{(m.name || m.email || '?')[0].toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mentorName}>{m.name || m.email || 'Unknown'}</Text>
                    <Text style={styles.mentorEmailSmall}>{m.email || 'No email'}</Text>
                  </View>
                  {selectedMentor?.email === m.email && (
                    <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.confirmBtn, assigning && { opacity: 0.6 }]}
              onPress={handleAssign}
              disabled={assigning}
            >
              {assigning
                ? <LoadingSpinner message="Assigning..." />
                : <Text style={styles.confirmBtnText}>Confirm Assignment</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  subtitle: { ...typography.small, color: colors.textMuted, marginTop: 2 },
  assignBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: radius.md,
  },
  assignBtnText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  card: { gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '700' },
  info: { flex: 1, gap: 4 },
  userEmail: { ...typography.h4 },
  mentorRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mentorEmail: { ...typography.small, color: colors.primary },
  removeBtn: { padding: 4 },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { ...typography.h4, color: colors.textSecondary },
  emptyHint: { ...typography.small, color: colors.textMuted, textAlign: 'center' },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: spacing.lg, gap: spacing.md, maxHeight: '85%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { ...typography.h3 },
  label: { ...typography.small, color: colors.textMuted, fontWeight: '600', marginBottom: -6 },
  input: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 12,
    color: colors.text, fontSize: 15,
  },
  mentorList: { maxHeight: 220, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  noMentors: { ...typography.bodySecondary, textAlign: 'center', padding: 20 },
  mentorItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  mentorItemActive: { backgroundColor: 'rgba(74,144,255,0.08)' },
  mentorAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  mentorAvatarText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  mentorName: { ...typography.body, fontWeight: '600' },
  mentorEmailSmall: { ...typography.small },
  confirmBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 14, alignItems: 'center',
  },
  confirmBtnText: { color: colors.white, fontWeight: '700', fontSize: 16 },
});
