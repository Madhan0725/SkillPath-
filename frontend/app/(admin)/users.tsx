import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, TextInput, Alert, Modal} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getUsers, blockUser, unblockUser, deleteUser, unlockReexam, adminResetPassword } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  blocked: boolean;
  skill: string;
}

export default function UsersScreen() {
  const [users, setUsers] = useState<User[]>([]);
  const [filtered, setFiltered] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Password Modal State
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const fetchUsers = async () => {
    try {
      const res = await getUsers();
      const u = res.data?.users ?? [];
      setUsers(u);
      setFiltered(u);
    } catch { } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(users.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  }, [search, users]);

  const handleBlock = (user: User) => {
    const action = user.blocked ? 'unblock' : 'block';
    Alert.alert(`${action.charAt(0).toUpperCase() + action.slice(1)} User`, `${action} ${user.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action.toUpperCase(), style: user.blocked ? 'default' : 'destructive',
        onPress: async () => {
          try {
            if (user.blocked) await unblockUser(user.id);
            else await blockUser(user.id);
            setUsers(prev => prev.map(u => u.id === user.id ? { ...u, blocked: !u.blocked } : u));
          } catch { Alert.alert('Error', `Could not ${action} user.`); }
        }
      }
    ]);
  };

  const handleDelete = (user: User) => {
    Alert.alert('Delete User', `Permanently delete ${user.name}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteUser(user.id);
            setUsers(prev => prev.filter(u => u.id !== user.id));
          } catch { Alert.alert('Error', 'Could not delete user.'); }
        }
      }
    ]);
  };

  const handleUnlockExam = (user: User) => {
    if (!user.skill) {
      Alert.alert('Error', 'This user has no active skill or role assigned yet to unlock.');
      return;
    }

    Alert.alert('Unlock Re-exam', `Allow ${user.name} to retake their exam for: ${user.skill}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlock', onPress: async () => {
          try {
            await unlockReexam({ user_id: user.id, skill: user.skill });
            Alert.alert('Success', 'Re-exam unlocked!');
          } catch { Alert.alert('Error', 'Could not unlock re-exam.'); }
        }
      }
    ]);
  };

  const openPasswordModal = (user: User) => {
    setSelectedUser(user);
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
      await adminResetPassword({ email: selectedUser!.email, new_password: newPassword });
      Alert.alert('Success', 'Password updated successfully!');
      setPasswordModalVisible(false);
    } catch {
      Alert.alert('Error', 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) return <LoadingSpinner fullScreen message="Loading users..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Users</Text>
        <Text style={styles.count}>{filtered.length}</Text>
      </View>

      <View style={styles.searchRow}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput style={styles.searchInput} placeholder="Search users..."
          placeholderTextColor={colors.textMuted} value={search} onChangeText={setSearch} />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={u => u.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchUsers(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No users found</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.userCard}>
            <View style={styles.userTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name[0]?.toUpperCase()}</Text>
              </View>
              <View style={styles.userInfo}>
                <Text style={styles.userName}>{item.name}</Text>
                <Text style={styles.userEmail}>{item.email}</Text>
              </View>
              {item.blocked && (
                <View style={styles.blockedBadge}>
                  <Text style={styles.blockedText}>BLOCKED</Text>
                </View>
              )}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, styles.actionPassword]}
                onPress={() => openPasswordModal(item)}>
                <Ionicons name="key" size={14} color="#3b82f6" />
                <Text style={[styles.actionText, { color: '#3b82f6' }]}>Password</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, styles.actionBlock]}
                onPress={() => handleBlock(item)}>
                <Ionicons name={item.blocked ? 'lock-open' : 'ban'} size={14} color={item.blocked ? colors.success : colors.warning} />
                <Text style={[styles.actionText, { color: item.blocked ? colors.success : colors.warning }]}>
                  {item.blocked ? 'Unblock' : 'Block'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, styles.actionExam]}
                onPress={() => handleUnlockExam(item)}>
                <Ionicons name="refresh-circle" size={14} color={colors.primary} />
                <Text style={[styles.actionText, { color: colors.primary }]}>Re-exam</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, styles.actionDelete]}
                onPress={() => handleDelete(item)}>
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
            <Text style={styles.modalSubtitle}>For {selectedUser?.name}</Text>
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
  count: { color: colors.primary, fontSize: 18, fontWeight: '700' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    marginHorizontal: spacing.md, marginBottom: spacing.sm,
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  userCard: { gap: 12 },
  userTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '700' },
  userInfo: { flex: 1 },
  userName: { ...typography.h4 },
  userEmail: { ...typography.small },
  blockedBadge: { backgroundColor: 'rgba(239,68,68,0.15)', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: colors.danger },
  blockedText: { color: colors.danger, fontSize: 10, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, width: '48%', justifyContent: 'center' },
  actionPassword: { borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.08)' },
  actionBlock: { borderColor: colors.warning, backgroundColor: 'rgba(245,158,11,0.08)' },
  actionExam: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.08)' },
  actionDelete: { borderColor: colors.danger, backgroundColor: 'rgba(239,68,68,0.08)' },
  actionText: { fontSize: 12, fontWeight: '600' },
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
