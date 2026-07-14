import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getNotifications, markNotification } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  created_at: string;
}

export default function NotificationsScreen() {
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifs = async () => {
    try {
      const res = await getNotifications();
      setNotifs(res.data);
    } catch { } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchNotifs(); }, []);

  const handleMark = async (id: string) => {
    try {
      await markNotification(id);
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    } catch { }
  };

  const typeIcon = (type: string): any => {
    if (type === 'task') return 'checkmark-circle';
    if (type === 'exam') return 'document-text';
    if (type === 'risk') return 'warning';
    if (type === 'broadcast') return 'megaphone';
    return 'notifications';
  };

  const typeColor = (type: string) => {
    if (type === 'risk') return colors.danger;
    if (type === 'exam') return colors.warning;
    if (type === 'broadcast') return colors.accentLight;
    return colors.primary;
  };

  if (loading) return <LoadingSpinner fullScreen message="Loading notifications..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Notifications</Text>
        <Text style={styles.unreadCount}>
          {notifs.filter(n => !n.read).length} unread
        </Text>
      </View>

      <FlatList
        data={notifs}
        keyExtractor={n => n.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchNotifs(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="notifications-outline" size={64} color={colors.textMuted} />
            <Text style={styles.emptyText}>No notifications</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => !item.read && handleMark(item.id)} activeOpacity={0.8}>
            <Card style={[styles.notifCard, !item.read && styles.notifUnread]}>
              <View style={styles.notifRow}>
                <View style={[styles.iconBox, { backgroundColor: `${typeColor(item.type)}20` }]}>
                  <Ionicons name={typeIcon(item.type)} size={22} color={typeColor(item.type)} />
                </View>
                <View style={styles.notifContent}>
                  <View style={styles.notifTop}>
                    <Text style={styles.notifTitle} numberOfLines={1}>{item.title}</Text>
                    {!item.read && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.notifMsg} numberOfLines={2}>{item.message}</Text>
                  <Text style={styles.notifTime}>
                    {new Date(item.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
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
  unreadCount: { ...typography.small, color: colors.primary, fontWeight: '600' },
  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  notifCard: { paddingVertical: 12 },
  notifUnread: { borderColor: colors.primary, borderWidth: 1 },
  notifRow: { flexDirection: 'row', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  notifContent: { flex: 1, gap: 2 },
  notifTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifTitle: { ...typography.h4, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  notifMsg: { ...typography.bodySecondary, lineHeight: 18 },
  notifTime: { ...typography.small, marginTop: 2 },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { ...typography.bodySecondary },
});
