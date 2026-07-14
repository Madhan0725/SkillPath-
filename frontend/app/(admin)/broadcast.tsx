import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ScrollView, Alert, Platform} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { broadcast } from '../../src/api/api';
import { Card } from '../../src/components/Card';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

const TARGETS = [
  { value: 'all', label: 'Everyone', icon: 'globe', color: colors.primary },
  { value: 'users', label: 'Users Only', icon: 'people', color: colors.success },
  { value: 'mentors', label: 'Mentors Only', icon: 'person-circle', color: colors.accentLight },
  { value: 'high_risk', label: 'High Risk', icon: 'warning', color: colors.danger },
];

export default function BroadcastScreen() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('all');
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      Alert.alert('Required', 'Fill in both title and message.');
      return;
    }
    Alert.alert(
      'Confirm Broadcast',
      `Send "${title}" to ${TARGETS.find(t => t.value === target)?.label}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Now', onPress: async () => {
            setSending(true);
            try {
              await broadcast({ title: title.trim(), message: message.trim(), target });
              Alert.alert('Sent! 🎉', 'Notification broadcast successfully.');
              setTitle('');
              setMessage('');
              setTarget('all');
            } catch {
              Alert.alert('Error', 'Could not send broadcast.');
            } finally {
              setSending(false);
            }
          }
        }
      ]
    );
  };

  const currentTarget = TARGETS.find(t => t.value === target);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.titleRow}>
          <Ionicons name="megaphone" size={28} color={colors.danger} />
          <Text style={styles.title}>Broadcast</Text>
        </View>
        <Text style={styles.subtitle}>Send push notifications to targeted groups.</Text>

        <Card style={styles.formCard}>
          {/* Target Selector */}
          <View style={styles.section}>
            <Text style={styles.label}>Send To</Text>
            <View style={styles.targetGrid}>
              {TARGETS.map((t) => (
                <TouchableOpacity
                  key={t.value}
                  style={[styles.targetChip, target === t.value && styles.targetChipActive,
                    target === t.value && { borderColor: t.color }]}
                  onPress={() => setTarget(t.value)}
                >
                  <Ionicons name={t.icon as any} size={18} color={target === t.value ? t.color : colors.textMuted} />
                  <Text style={[styles.targetText, target === t.value && { color: t.color, fontWeight: '700' }]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Preview Badge */}
          {currentTarget && (
            <View style={[styles.previewBadge, { backgroundColor: `${currentTarget.color}15`, borderColor: currentTarget.color }]}>
              <Ionicons name={currentTarget.icon as any} size={14} color={currentTarget.color} />
              <Text style={[styles.previewText, { color: currentTarget.color }]}>
                Broadcasting to {currentTarget.label}
              </Text>
            </View>
          )}

          {/* Title */}
          <View style={styles.section}>
            <Text style={styles.label}>Notification Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., New Feature Released!"
              placeholderTextColor={colors.textMuted}
              value={title}
              onChangeText={setTitle}
              maxLength={80}
            />
            <Text style={styles.charCount}>{title.length}/80</Text>
          </View>

          {/* Message */}
          <View style={styles.section}>
            <Text style={styles.label}>Message</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Write your broadcast message here..."
              placeholderTextColor={colors.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              maxLength={500}
            />
            <Text style={styles.charCount}>{message.length}/500</Text>
          </View>

          {/* Preview Card */}
          {(title || message) && (
            <View style={styles.previewCard}>
              <Text style={styles.previewLabel}>Preview</Text>
              <View style={styles.notifPreview}>
                <Ionicons name="notifications" size={20} color={colors.warning} />
                <View style={styles.notifContent}>
                  <Text style={styles.notifTitle}>{title || 'Notification Title'}</Text>
                  <Text style={styles.notifMsg} numberOfLines={2}>{message || 'Your message...'}</Text>
                </View>
              </View>
            </View>
          )}

          <TouchableOpacity
            style={[styles.sendBtn, sending && styles.btnDisabled]}
            onPress={handleSend}
            disabled={sending}
          >
            <Ionicons name={sending ? 'hourglass' : 'send'} size={18} color={colors.white} />
            <Text style={styles.sendBtnText}>{sending ? 'Sending...' : 'Send Broadcast'}</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  title: { ...typography.h2 },
  subtitle: { ...typography.bodySecondary, marginBottom: spacing.lg },
  formCard: { gap: spacing.md },
  section: { gap: 8 },
  label: { ...typography.label },
  targetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  targetChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  targetChipActive: { backgroundColor: 'rgba(74,144,255,0.08)' },
  targetText: { ...typography.small, color: colors.textSecondary },
  previewBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: radius.md, padding: 10,
  },
  previewText: { fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1,
    borderColor: colors.border, paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12, color: colors.text, fontSize: 15,
  },
  textArea: { minHeight: 110, paddingTop: 12 },
  charCount: { ...typography.small, textAlign: 'right' },
  previewCard: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    padding: spacing.md, gap: 8, backgroundColor: colors.surface,
  },
  previewLabel: { ...typography.small, color: colors.primary, fontWeight: '600' },
  notifPreview: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  notifContent: { flex: 1, gap: 2 },
  notifTitle: { ...typography.body, fontWeight: '700' },
  notifMsg: { ...typography.small, lineHeight: 16 },
  sendBtn: {
    backgroundColor: colors.danger, borderRadius: radius.md,
    paddingVertical: 16, alignItems: 'center', flexDirection: 'row',
    justifyContent: 'center', gap: 8,
    shadowColor: colors.danger, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  btnDisabled: { opacity: 0.6 },
  sendBtnText: { ...typography.button },
});
