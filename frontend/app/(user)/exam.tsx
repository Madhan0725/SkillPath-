import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, FlatList, TextInput} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { startExam, submitExam, getExamHistory } from '../../src/api/api';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Question { id: string; question: string; options: string[]; }
interface Exam { id: string; skill: string; questions: Question[]; }
interface HistoryItem { id: string; skill: string; score: number; total: number; date: string; passed: boolean; }

interface PickerItem { label: string; value: string; type: 'skill' | 'role'; }

const ALL_ITEMS: PickerItem[] = [
  // Career roles
  { label: 'Frontend', value: 'frontend', type: 'role' },
  { label: 'Backend', value: 'backend', type: 'role' },
  { label: 'Full Stack', value: 'fullstack', type: 'role' },
  { label: 'Data Science', value: 'data', type: 'role' },
  { label: 'Cloud', value: 'cloud', type: 'role' },
  { label: 'Cybersecurity', value: 'cybersecurity', type: 'role' },
  { label: 'AI / ML', value: 'ai', type: 'role' },
  // Individual skills
  { label: 'Python', value: 'python', type: 'skill' },
  { label: 'JavaScript', value: 'javascript', type: 'skill' },
  { label: 'React', value: 'react', type: 'skill' },
  { label: 'Node.js', value: 'nodejs', type: 'skill' },
  { label: 'Django', value: 'django', type: 'skill' },
  { label: 'HTML', value: 'html', type: 'skill' },
  { label: 'CSS', value: 'css', type: 'skill' },
  { label: 'UI Design', value: 'ui_design', type: 'skill' },
  { label: 'API Design', value: 'api_design', type: 'skill' },
  { label: 'Database', value: 'database', type: 'skill' },
  { label: 'Authentication', value: 'authentication', type: 'skill' },
  { label: 'Pandas', value: 'pandas', type: 'skill' },
  { label: 'Data Visualization', value: 'data_visualization', type: 'skill' },
  { label: 'Statistics', value: 'statistics', type: 'skill' },
  { label: 'SQL', value: 'sql', type: 'skill' },
  { label: 'Linux', value: 'linux', type: 'skill' },
  { label: 'Networking', value: 'networking', type: 'skill' },
  { label: 'AWS Basics', value: 'aws_basics', type: 'skill' },
  { label: 'Docker', value: 'docker', type: 'skill' },
  { label: 'Cloud Security', value: 'cloud_security', type: 'skill' },
  { label: 'Network Security', value: 'network_security', type: 'skill' },
  { label: 'Penetration Testing', value: 'penetration_testing', type: 'skill' },
  { label: 'Ethical Hacking', value: 'ethical_hacking', type: 'skill' },
  { label: 'Web Security', value: 'web_security', type: 'skill' },
  { label: 'Machine Learning', value: 'machine_learning', type: 'skill' },
  { label: 'Deep Learning', value: 'deep_learning', type: 'skill' },
  { label: 'NLP', value: 'nlp', type: 'skill' },
  { label: 'Model Deployment', value: 'model_deployment', type: 'skill' },
];


import { useRouter, useLocalSearchParams } from 'expo-router';

export default function ExamScreen() {
  const params = useLocalSearchParams();
  const [tab, setTab] = useState<'start' | 'exam' | 'history'>('start');
  const [selectedSkill, setSelectedSkill] = useState((params.autoSkill as string) || '');
  const [search, setSearch] = useState('');
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [histLoading, setHistLoading] = useState(false);
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean } | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return q ? ALL_ITEMS.filter(i => i.label.toLowerCase().includes(q) || i.value.toLowerCase().includes(q)) : ALL_ITEMS;
  }, [search]);

  const roles = filtered.filter(i => i.type === 'role');
  const skills = filtered.filter(i => i.type === 'skill');

  const fetchHistory = async () => {
    setHistLoading(true);
    try {
      const res = await getExamHistory();
      setHistory(Array.isArray(res.data) ? res.data : []);
    } catch { } finally {
      setHistLoading(false);
    }
  };

  useEffect(() => { if (tab === 'history') fetchHistory(); }, [tab]);

  const handleStart = async (overrideSkill?: string) => {
    const targetSkill = overrideSkill || selectedSkill;
    if (!targetSkill) { Alert.alert('Select Skill', 'Please choose a skill to take the exam.'); return; }
    setLoading(true);
    try {
      const selectedItem = ALL_ITEMS.find(i => i.value === targetSkill || i.label === targetSkill);
      // If it's a role-type (e.g. "frontend"), send role=frontend, skill=''
      // If it's a skill-type (e.g. "python"), send role='', skill=Python
      const payload = selectedItem?.type === 'role'
        ? { role: targetSkill, skill: '' }
        : { role: '', skill: selectedItem?.label ?? targetSkill };
      const res = await startExam(payload);
      const examData = res.data;
      if (examData?.error) { Alert.alert('No Questions', examData.error); return; }
      // Ensure questions is always an array
      setExam({ ...examData, questions: examData?.questions ?? [] });
      setAnswers({});
      setResult(null);
      setTab('exam');
    } catch { Alert.alert('Error', 'Could not start exam. Try again.'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    // Automatically start if directed from tasks
    if (params.autoSkill) {
      handleStart(params.autoSkill as string);
    }
  }, [params.autoSkill]);

  const handleSubmit = async () => {
    if (!exam) return;
    const qs = exam.questions ?? [];
    if (Object.keys(answers).length < qs.length) {
      Alert.alert('Incomplete', 'Please answer all questions before submitting.');
      return;
    }
    setLoading(true);
    try {
      // Convert answers map to array of {id, answer} expected by backend
      const answersArray = qs.map((q, idx) => ({
        id: idx,
        answer: answers[q.id] ?? '',
      }));
      const selectedItem = ALL_ITEMS.find(i => i.value === selectedSkill);
      const role = selectedItem?.type === 'role' ? selectedSkill : '';
      const skill = selectedItem?.type === 'skill' ? (selectedItem?.label ?? selectedSkill) : exam.skill;
      const res = await submitExam({ role, skill, answers: answersArray });
      const data = res.data;
      setResult(data?.error ? null : data);
      if (data?.error) Alert.alert('Error', data.error);
    } catch { Alert.alert('Error', 'Could not submit exam.'); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Tabs */}
      <View style={styles.tabs}>
        {(['start', 'history'] as const).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => { setTab(t); setExam(null); setResult(null); }}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'start' ? 'Take Exam' : 'History'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {/* Start Tab */}
        {tab === 'start' && !exam && !result && (
          <>
            {/* Search bar */}
            <View style={styles.searchRow}>
              <Ionicons name="search" size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search skill or role..."
                placeholderTextColor={colors.textMuted}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Roles */}
            {roles.length > 0 && (
              <>
                <Text style={styles.groupLabel}>🎯 Career Roles</Text>
                {roles.map(item => (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.listItem, selectedSkill === item.value && styles.listItemActive]}
                    onPress={() => setSelectedSkill(item.value)}
                  >
                    <Text style={[styles.listItemText, selectedSkill === item.value && styles.listItemTextActive]}>
                      {item.label}
                    </Text>
                    {selectedSkill === item.value && (
                      <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                ))}
              </>
            )}

            {/* Skills */}
            {skills.length > 0 && (
              <>
                <Text style={styles.groupLabel}>🛠 Individual Skills</Text>
                {skills.map(item => (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.listItem, selectedSkill === item.value && styles.listItemActive]}
                    onPress={() => setSelectedSkill(item.value)}
                  >
                    <Text style={[styles.listItemText, selectedSkill === item.value && styles.listItemTextActive]}>
                      {item.label}
                    </Text>
                    {selectedSkill === item.value && (
                      <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                ))}
              </>
            )}

            {filtered.length === 0 && (
              <View style={styles.empty}>
                <Ionicons name="search-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyText}>No results for "{search}"</Text>
              </View>
            )}

            {selectedSkill ? (
              <View style={styles.selectedBanner}>
                <Text style={styles.selectedBannerText}>Selected: <Text style={{ color: colors.primary, fontWeight: '700' }}>{ALL_ITEMS.find(i => i.value === selectedSkill)?.label ?? selectedSkill}</Text></Text>
              </View>
            ) : null}

            <TouchableOpacity style={[styles.startBtn, loading && styles.btnDisabled]}
              onPress={() => handleStart()} disabled={loading}>
              {loading ? <LoadingSpinner message="Loading exam..." /> : (
                <>
                  <Ionicons name="play-circle" size={22} color={colors.white} />
                  <Text style={styles.startBtnText}>Start Exam</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}

        {/* Exam Tab */}
        {tab === 'exam' && exam && !result && (
          <>
            <View style={styles.examHeader}>
              <Text style={styles.examSkill}>{exam.skill}</Text>
              <Text style={styles.examCount}>{Object.keys(answers).length}/{(exam.questions ?? []).length} answered</Text>
            </View>
            {(exam.questions ?? []).map((q, qi) => (
              <Card key={q.id} style={styles.qCard}>
                <Text style={styles.qText}>{qi + 1}. {q.question}</Text>
                {q.options.map((opt, oi) => (
                  <TouchableOpacity
                    key={oi}
                    style={[styles.option, answers[q.id] === opt && styles.optionSelected]}
                    onPress={() => setAnswers(prev => ({ ...prev, [q.id]: opt }))}
                  >
                    <View style={[styles.optionDot, answers[q.id] === opt && styles.optionDotSelected]} />
                    <Text style={[styles.optionText, answers[q.id] === opt && styles.optionTextSelected]}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </Card>
            ))}
            <TouchableOpacity style={[styles.submitBtn, loading && styles.btnDisabled]}
              onPress={handleSubmit} disabled={loading}>
              <Text style={styles.startBtnText}>{loading ? 'Submitting...' : 'Submit Exam'}</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Result */}
        {result && (
          <View style={styles.resultCard}>
            <Ionicons
              name={result.passed ? 'trophy' : 'close-circle'}
              size={64}
              color={result.passed ? colors.warning : colors.danger}
            />
            <Text style={styles.resultTitle}>{result.passed ? 'Passed! 🎉' : 'Better Luck Next Time'}</Text>
            <Text style={styles.resultScore}>{result.score}/{result.total}</Text>
            <Text style={styles.resultSub}>({Math.round((result.score / result.total) * 100)}%)</Text>
            <TouchableOpacity style={styles.startBtn} onPress={() => { setExam(null); setResult(null); setTab('start'); }}>
              <Text style={styles.startBtnText}>Take Another Exam</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* History Tab */}
        {tab === 'history' && (
          histLoading ? <LoadingSpinner message="Loading history..." /> :
            history.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="document-text-outline" size={56} color={colors.textMuted} />
                <Text style={styles.emptyText}>No exam history yet</Text>
              </View>
            ) : history.map((item) => (
              <Card key={item.id} style={styles.histCard}>
                <View style={styles.histRow}>
                  <Text style={styles.histSkill}>{item.skill}</Text>
                  <View style={[styles.passBadge, { backgroundColor: item.passed ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)' }]}>
                    <Text style={[styles.passBadgeText, { color: item.passed ? colors.success : colors.danger }]}>
                      {item.passed ? 'PASS' : 'FAIL'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.histScore}>{item.score}/{item.total} · {item.date}</Text>
              </Card>
            ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: colors.primary },
  tabText: { ...typography.body, color: colors.textMuted },
  tabTextActive: { color: colors.primary, fontWeight: '600' },
  container: { padding: spacing.md, paddingBottom: 40, gap: spacing.md },
  sectionTitle: { ...typography.h3 },
  skillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  skillChip: {
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.full,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
  },
  skillChipActive: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.15)' },
  skillChipText: { ...typography.body, color: colors.textSecondary },
  skillChipTextActive: { color: colors.primary, fontWeight: '600' },
  startBtn: {
    backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 16,
    alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8,
  },
  startBtnText: { ...typography.button },
  btnDisabled: { opacity: 0.6 },
  examHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  examSkill: { ...typography.h3 },
  examCount: { ...typography.small },
  qCard: { gap: 12 },
  qText: { ...typography.body, fontWeight: '600', lineHeight: 22 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.1)' },
  optionDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border },
  optionDotSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  optionText: { ...typography.body, color: colors.textSecondary, flex: 1 },
  optionTextSelected: { color: colors.primary, fontWeight: '600' },
  submitBtn: {
    backgroundColor: colors.success, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center',
  },
  resultCard: { alignItems: 'center', gap: 16, paddingTop: 40 },
  resultTitle: { ...typography.h2 },
  resultScore: { fontSize: 48, fontWeight: '700', color: colors.primary },
  resultSub: { ...typography.bodySecondary },
  histCard: { marginBottom: 0 },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  histSkill: { ...typography.h4 },
  passBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  passBadgeText: { fontSize: 11, fontWeight: '700' },
  histScore: { ...typography.small },
  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { ...typography.bodySecondary },
  // Search picker styles
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.card, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  groupLabel: {
    ...typography.small,
    color: colors.textMuted,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: 4,
    marginBottom: 2,
  },
  listItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, paddingHorizontal: 16,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  listItemActive: { borderColor: colors.primary, backgroundColor: 'rgba(74,144,255,0.08)' },
  listItemText: { ...typography.body, color: colors.textSecondary },
  listItemTextActive: { color: colors.primary, fontWeight: '600' },
  selectedBanner: {
    backgroundColor: 'rgba(74,144,255,0.1)',
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  selectedBannerText: { ...typography.body, color: colors.text },
});
