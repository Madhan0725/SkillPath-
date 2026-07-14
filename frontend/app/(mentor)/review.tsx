import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Modal, TextInput,
  Platform, Alert} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mentorStudents, mentorReviews, scheduleReview, completeReview } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Review {
  id: string;
  student_name: string;
  student_id: string;
  date: string;
  notes: string;
  status: 'scheduled' | 'completed';
}

interface Student { id: string; name: string; }

export default function ReviewScreen() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [showStudentPicker, setShowStudentPicker] = useState(false);
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchData = async () => {
    try {
      const [studentsRes, reviewsRes] = await Promise.all([
        mentorStudents(),
        mentorReviews()
      ]);
      
      const safeStudents = studentsRes.data?.students || [];
      setStudents(safeStudents.map((s: any) => ({ id: s.id, name: s.name })));
      
      const formattedReviews = (reviewsRes.data?.reviews || []).map((r: any) => ({
        id: r.id,
        student_id: r.student,
        student_name: safeStudents.find((s: any) => s.id === r.student)?.name || r.student.split('@')[0],
        date: r.reviewTime,
        notes: r.notes,
        status: r.status?.toLowerCase() || 'scheduled',
      }));
      
      setReviews(formattedReviews);
    } catch { } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleSchedule = async () => {
    if (!selectedStudentId || !date.trim()) {
      Alert.alert('Missing Info', 'Please select a student and enter a date.');
      return;
    }
    setCreating(true);
    try {
      const res = await scheduleReview({ student_id: selectedStudentId, date: date.trim(), notes: notes.trim() });
      setReviews(prev => [...prev, {
        id: res.data.reviewId,
        student_id: selectedStudentId,
        student_name: selectedStudent,
        date: date.trim(),
        notes: notes.trim(),
        status: 'scheduled'
      }]);
      setShowModal(false);
      setSelectedStudent('');
      setSelectedStudentId('');
      setDate('');
      setNotes('');
    } catch {
      Alert.alert('Error', 'Could not schedule review.');
    } finally {
      setCreating(false);
    }
  };

  const handleComplete = async (reviewId: string) => {
    Alert.alert('Complete Review', 'Mark this review as completed?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Complete', onPress: async () => {
          try {
            await completeReview(reviewId);
            setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, status: 'completed' } : r));
          } catch {
            Alert.alert('Error', 'Could not complete review.');
          }
        }
      }
    ]);
  };

  if (loading) return <LoadingSpinner fullScreen message="Loading reviews..." />;

  const pending = reviews.filter(r => r.status === 'scheduled');
  const completed = reviews.filter(r => r.status === 'completed');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Reviews</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowModal(true)}>
          <Ionicons name="add" size={20} color={colors.white} />
          <Text style={styles.addBtnText}>Schedule</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={[...pending, ...completed]}
        keyExtractor={r => r.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(); }} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="clipboard-outline" size={56} color={colors.textMuted} />
            <Text style={styles.emptyText}>No reviews scheduled</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={StyleSheet.flatten([styles.reviewCard, item.status === 'completed' && styles.reviewDone])}>
            <View style={styles.reviewTop}>
              <View style={styles.reviewInfo}>
                <Text style={styles.reviewStudent}>{item.student_name}</Text>
                <Text style={styles.reviewDate}>
                  <Ionicons name="calendar" size={12} color={colors.textMuted} /> {item.date}
                </Text>
              </View>
              <View style={[styles.statusBadge,
                item.status === 'completed'
                  ? styles.statusDone
                  : styles.statusPending
              ]}>
                <Text style={[styles.statusText,
                  { color: item.status === 'completed' ? colors.success : colors.warning }
                ]}>
                  {item.status.toUpperCase()}
                </Text>
              </View>
            </View>
            {item.notes ? <Text style={styles.reviewNotes}>{item.notes}</Text> : null}
            {item.status !== 'completed' && (
              <TouchableOpacity style={styles.completeBtn} onPress={() => handleComplete(item.id)}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={styles.completeBtnText}>Mark as Completed</Text>
              </TouchableOpacity>
            )}
          </Card>
        )}
      />

      {/* Schedule Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Schedule Review</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Student Picker */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Student</Text>
              <TouchableOpacity style={styles.pickerBtn} onPress={() => setShowStudentPicker(true)}>
                <Text style={selectedStudentId ? styles.pickerSelected : styles.pickerPlaceholder}>
                  {selectedStudent || 'Select a student...'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <TextInput style={styles.input} placeholder="2026-04-01"
                placeholderTextColor={colors.textMuted} value={date} onChangeText={setDate} />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Notes (optional)</Text>
              <TextInput style={[styles.input, styles.textArea]} placeholder="Add review notes..."
                placeholderTextColor={colors.textMuted} value={notes} onChangeText={setNotes}
                multiline numberOfLines={3} textAlignVertical="top" />
            </View>

            <TouchableOpacity style={[styles.scheduleBtn, creating && styles.btnDisabled]}
              onPress={handleSchedule} disabled={creating}>
              <Text style={styles.scheduleBtnText}>{creating ? 'Scheduling...' : 'Schedule Review'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Student Picker Modal */}
      <Modal visible={showStudentPicker} transparent animationType="fade" onRequestClose={() => setShowStudentPicker(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setShowStudentPicker(false)}>
          <View style={styles.pickerModal}>
            <Text style={styles.pickerTitle}>Select Student</Text>
            {students.map(s => (
              <TouchableOpacity key={s.id} style={styles.pickerItem}
                onPress={() => { setSelectedStudent(s.name); setSelectedStudentId(s.id); setShowStudentPicker(false); }}>
                <Text style={styles.pickerItemText}>{s.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, paddingTop: spacing.lg },
  title: { ...typography.h2 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: colors.accentLight, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8,
  },
  addBtnText: { color: colors.white, fontSize: 14, fontWeight: '600' },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  reviewCard: { gap: 10 },
  reviewDone: { opacity: 0.7 },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  reviewInfo: { flex: 1, gap: 4 },
  reviewStudent: { ...typography.h4 },
  reviewDate: { ...typography.small },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  statusPending: { borderColor: colors.warning, backgroundColor: 'rgba(245,158,11,0.12)' },
  statusDone: { borderColor: colors.success, backgroundColor: 'rgba(16,185,129,0.12)' },
  statusText: { fontSize: 10, fontWeight: '700' },
  reviewNotes: { ...typography.bodySecondary, lineHeight: 18 },
  completeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderColor: colors.success, borderRadius: radius.md,
    paddingVertical: 8, paddingHorizontal: 12, alignSelf: 'flex-start',
  },
  completeBtnText: { color: colors.success, fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyText: { ...typography.bodySecondary },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modal: {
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
  textArea: { paddingTop: 12, minHeight: 80 },
  pickerBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: 14,
  },
  pickerSelected: { color: colors.text, fontSize: 15 },
  pickerPlaceholder: { color: colors.textMuted, fontSize: 15 },
  scheduleBtn: {
    backgroundColor: colors.accentLight, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled: { opacity: 0.6 },
  scheduleBtnText: { ...typography.button },
  pickerModal: {
    backgroundColor: colors.surface, borderRadius: radius.lg,
    margin: spacing.lg, padding: spacing.md, gap: 4,
  },
  pickerTitle: { ...typography.h4, marginBottom: spacing.sm },
  pickerItem: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  pickerItemText: { ...typography.body },
});
