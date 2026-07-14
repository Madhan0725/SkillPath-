import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getTodayTasks, completeTask } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { ErrorMessage } from '../../src/components/ErrorMessage';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Task { id: string; title: string; description: string; completed: boolean; skill: string; }

export default function TasksScreen() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [completing, setCompleting] = useState<string | null>(null);
  const [currentSkill, setCurrentSkill] = useState('');
  // keep track of completed task strings to persist across re-renders
  const [completedCache, setCompletedCache] = useState<string[]>([]);

  const fetchTasks = async () => {
    try {
      const res = await getTodayTasks();
      const raw = res.data;

      // Backend returns { skill, tasks: ["string", ...] }
      // Transform into Task[] expected by the UI
      let list: Task[] = [];

      if (Array.isArray(raw)) {
        // Already an array of task objects (future-proof)
        list = raw;
      } else if (Array.isArray(raw?.tasks)) {
        const skill: string = raw.skill ?? '';
        const completed: string[] = raw.completed ?? [];
        setCompletedCache(completed);
        list = (raw.tasks as string[]).map((title, idx) => ({
          id: `${idx}`,
          title,
          description: '',
          completed: completed.includes(title),
          skill,
        }));
      }

      setTasks(list);
      setError('');
      // store skill for the complete call
      setCurrentSkill(raw?.skill ?? '');
    } catch {
      setError("Couldn't load tasks. Pull to refresh.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchTasks(); }, []);

  const handleComplete = async (taskId: string, title: string) => {
    setCompleting(taskId);
    try {
      const res = await completeTask(currentSkill, title);
      setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, completed: true } : t));
      
      if (res.data?.all_completed) {
        Alert.alert('Skill Completed! 🎉', `You have completed all tasks for ${currentSkill}. Up next: Exam!`, [
          { text: 'Take Exam', onPress: () => router.replace({ pathname: '/(user)/exam', params: { autoSkill: currentSkill } } as any) }
        ]);
      }
    } catch {
      Alert.alert('Error', 'Could not mark task as complete.');
    } finally {
      setCompleting(null);
    }
  };

  const done = tasks.filter(t => t.completed).length;

  if (loading) return <LoadingSpinner fullScreen message="Loading tasks..." />;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Today's Tasks</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{done}/{tasks.length}</Text>
        </View>
      </View>

      {error ? <ErrorMessage message={error} onRetry={fetchTasks} /> : null}

      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchTasks(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="checkmark-done-circle" size={56} color={colors.success} />
            <Text style={styles.emptyText}>All done for today! 🎉</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={[styles.taskCard, item.completed && styles.taskDone]}>
            <View style={styles.taskTop}>
              <View style={[styles.skillTag, item.completed && styles.skillTagDone]}>
                <Text style={styles.skillTagText}>{item.skill}</Text>
              </View>
              {item.completed && <Ionicons name="checkmark-circle" size={20} color={colors.success} />}
            </View>
            <Text style={[styles.taskTitle, item.completed && styles.taskTitleDone]}>{item.title}</Text>
            <Text style={styles.taskDesc}>{item.description}</Text>
            {!item.completed && (
              <TouchableOpacity
                style={[styles.completeBtn, completing === item.id && styles.completeBtnLoading]}
                onPress={() => handleComplete(item.id, item.title)}
                disabled={completing === item.id}
              >
                <Ionicons name={completing === item.id ? 'hourglass' : 'checkmark'} size={16} color={colors.white} />
                <Text style={styles.completeBtnText}>
                  {completing === item.id ? 'Completing...' : 'Mark Complete'}
                </Text>
              </TouchableOpacity>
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
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.md, paddingTop: spacing.lg,
  },
  title: { ...typography.h2 },
  badge: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    paddingHorizontal: 12, paddingVertical: 4,
  },
  badgeText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  taskCard: { gap: 8 },
  taskDone: { opacity: 0.65 },
  taskTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skillTag: {
    backgroundColor: 'rgba(74,144,255,0.15)', borderRadius: radius.full,
    paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: colors.primary,
  },
  skillTagDone: { borderColor: colors.success, backgroundColor: 'rgba(16,185,129,0.1)' },
  skillTagText: { color: colors.primary, fontSize: 11, fontWeight: '600' },
  taskTitle: { ...typography.h4 },
  taskTitleDone: { textDecorationLine: 'line-through', color: colors.textSecondary },
  taskDesc: { ...typography.bodySecondary, lineHeight: 20 },
  completeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start',
    marginTop: 4,
  },
  completeBtnLoading: { opacity: 0.6 },
  completeBtnText: { color: colors.white, fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { ...typography.h4, color: colors.textSecondary },
});
