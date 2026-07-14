import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, Modal, TextInput
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getMentors, blockMentor, unblockMentor, approveMentor, deleteMentor, adminResetPassword } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Mentor {
  id: string;
  name: string;
  email: string;
  approved: boolean;
  blocked: boolean;
  total_students: number;
}

export default function MentorsScreen() {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Password Modal State
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [selectedMentor, setSelectedMentor] = useState<Mentor | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const fetchMentors = async () => {
    try {
      const res = await getMentors();
      setMentors(res.data?.mentors ?? []);
    } catch { } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchMentors(); }, []);

  const handleApprove = (m: Mentor) => {
    Alert.alert('Approve Mentor', `Approve ${m.name} as a mentor?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve', onPress: async () => {
          try {
            await approveMentor(m.id);
            setMentors(prev => prev.map(x => x.id === m.id ? { ...x, approved: true } : x));
          } catch { Alert.alert('Error', 'Could not approve mentor.'); }
        }
      }
    ]);
  };

  const handleBlock = (m: Mentor) => {
    const action = m.blocked ? 'unblock' : 'block';
    Alert.alert(`${action.charAt(0).toUpperCase() + action.slice(1)} Mentor`, `${action} ${m.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action.toUpperCase(), style: 'destructive',
        onPress: async () => {
          try {
            if (m.blocked) await unblockMentor(m.id);
            else await blockMentor(m.id);
            setMentors(prev => prev.map(x => x.id === m.id ? { ...x, blocked: !x.blocked } : x));
          } catch { Alert.alert('Error', `Could not ${action} mentor.`); }
        }
      }
    ]);
  };

  const handleDelete = (m: Mentor) => {
    Alert.alert('Delete Mentor', `Are you sure you want to completely remove ${m.name}? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteMentor(m.id);
            setMentors(prev => prev.filter(x => x.id !== m.id));
          } catch { Alert.alert('Error', 'Could not delete mentor.'); }
        }
      }
    ]);
  };

  const openPasswordModal = (m: Mentor) => {
    setSelectedMentor(m);
    setNewPassword('');
    setPasswordModalVisible(true);
  };

  const handleChangePassword = async () => {
    if (!newPassword.trim() || newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters.');
      return;
    }
    setSavingPassword(true);
    try {
      await adminResetPassword({ email: selectedMentor!.email, new_password: newPassword });
      Alert.alert('Success', 'Password updated successfully!');
      setPasswordModalVisible(false);
    } catch {
      Alert.alert('Error', 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen message="Loading mentors..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Mentors</Text>
        <Text style={styles.count}>{mentors.length}</Text>
      </View>

      <FlatList
        data={mentors}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchMentors(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="person-circle-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No mentors found</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.mentorCard}>
            <View style={styles.mentorTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name[0]?.toUpperCase()}</Text>
              </View>
              <View style={styles.mentorInfo}>
                <Text style={styles.mentorName}>{item.name}</Text>
                <Text style={styles.mentorEmail}>{item.email}</Text>
                <Text style={styles.studentCount}>{item.total_students} students</Text>
              </View>
              <View style={styles.badges}>
                {item.approved ? (
                  <View style={styles.approvedBadge}><Text style={styles.approvedText}>APPROVED</Text></View>
                ) : (
                  <View style={styles.pendingBadge}><Text style={styles.pendingText}>PENDING</Text></View>
                )}
                {item.blocked && (
                  <View style={styles.blockedBadge}><Text style={styles.blockedText}>BLOCKED</Text></View>
                )}
              </View>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, styles.actionPassword]}
                onPress={() => openPasswordModal(item)}>
                <Ionicons name="key" size={14} color="#3b82f6" />
                <Text style={[styles.actionText, { color: '#3b82f6' }]}>Password</Text>
              </TouchableOpacity>

              {!item.approved && (
                <TouchableOpacity style={[styles.actionBtn, styles.actionApprove]} onPress={() => handleApprove(item)}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                  <Text style={[styles.actionText, { color: colors.success }]}>Approve</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.actionBtn, styles.actionBlock]} onPress={() => handleBlock(item)}>
                <Ionicons name={item.blocked ? 'lock-open' : 'ban'} size={14} color={item.blocked ? colors.success : colors.warning} />
                <Text style={[styles.actionText, { color: item.blocked ? colors.success : colors.warning }]}>
                  {item.blocked ? 'Unblock' : 'Block'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, styles.actionDelete]} onPress={() => handleDelete(item)}>
                <Ionicons name="trash" size={14} color={colors.danger} />
                <Text style={[styles.actionText, { color: colors.danger }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}
      />

      <Modal visible={passwordModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Password</Text>
            <Text style={styles.modalSubtitle}>For {selectedMentor?.name}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="New Password (min 6 chars)"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setPasswordModalVisible(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangePassword} disabled={savingPassword}>
                <Text style={styles.modalBtnSaveText}>{savingPassword ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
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
  count: { color: colors.accentLight, fontSize: 18, fontWeight: '700' },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  mentorCard: { gap: 12 },
  mentorTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: 20, fontWeight: '700' },
  mentorInfo: { flex: 1, gap: 2 },
  mentorName: { ...typography.h4 },
  mentorEmail: { ...typography.small },
  studentCount: { color: colors.primary, fontSize: 12, fontWeight: '600', marginTop: 2 },
  badges: { gap: 4 },
  approvedBadge: { backgroundColor: 'rgba(16,185,129,0.15)', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.success },
  approvedText: { color: colors.success, fontSize: 9, fontWeight: '700' },
  pendingBadge: { backgroundColor: 'rgba(245,158,11,0.15)', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.warning },
  pendingText: { color: colors.warning, fontSize: 9, fontWeight: '700' },
  blockedBadge: { backgroundColor: 'rgba(239,68,68,0.15)', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.danger },
  blockedText: { color: colors.danger, fontSize: 9, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, width: '48%', justifyContent: 'center' },
  actionText: { fontSize: 12, fontWeight: '600' },
  actionPassword: { borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.08)' },
  actionApprove: { borderColor: colors.success, backgroundColor: 'rgba(16,185,129,0.08)' },
  actionBlock: { borderColor: colors.warning, backgroundColor: 'rgba(245,158,11,0.08)' },
  actionDelete: { borderColor: colors.danger, backgroundColor: 'rgba(239,68,68,0.08)' },
  empty: { alignItems: 'center', paddingTop: 60, gap: 10 },
  emptyText: { ...typography.bodySecondary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  modalContent: { width: '100%', backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  modalTitle: { ...typography.h3, color: colors.text, textAlign: 'center' },
  modalSubtitle: { ...typography.bodySecondary, textAlign: 'center', marginBottom: spacing.sm },
  modalInput: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.md, color: colors.text },
  modalButtons: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  modalBtnCancel: { flex: 1, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center' },
  modalBtnCancelText: { color: colors.text, fontWeight: '600' },
  modalBtnSave: { flex: 1, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center' },
  modalBtnSaveText: { color: colors.white, fontWeight: '600' },
});
