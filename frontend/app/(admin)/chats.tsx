import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Animated,
  Platform, ActivityIndicator, Alert, Modal, Pressable
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  adminChats, getMessages, adminReplyChat,
  adminClearChat, adminDeleteChat, adminForceDeleteMessage
} from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

// ─── Types ───────────────────────────────────────────────────────────────────
interface Chat {
  id: string; user: string; mentor: string;
  user_name?: string; mentor_name?: string;
  last_message: string; createdAt: number;
}
interface Message {
  id: string; chatId?: string; sender: string; receiver?: string;
  message: string; role?: string;
  createdAt?: number; timestamp?: number;
  deletedFor?: string[]; deletedForEveryone?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatTime = (m: Message) => {
  const ts = m.createdAt ?? (m.timestamp ? (String(m.timestamp).length === 10 ? Number(m.timestamp) * 1000 : Number(m.timestamp)) : 0);
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// ═════════════════════════════════════════════════════════════════════════════
export default function AdminChatsScreen() {
  const { user: authUser } = useAuth();

  // ── Chat list state ────────────────────────────────────────────────────────
  const [chats, setChats]               = useState<Chat[]>([]);
  const [loading, setLoading]           = useState(true);
  const [selectedChats, setSelectedChats] = useState<string[]>([]);

  // ── Active chat / messages state ───────────────────────────────────────────
  const [activeChat, setActiveChat]     = useState<Chat | null>(null);
  const [messages, setMessages]         = useState<Message[]>([]);
  const [msgLoading, setMsgLoading]     = useState(false);
  const [text, setText]                 = useState('');
  const [sending, setSending]           = useState(false);

  // ── Message selection (WhatsApp long-press) ────────────────────────────────
  const [selectedMsgs, setSelectedMsgs] = useState<string[]>([]);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [showMenu, setShowMenu]         = useState(false);  // ⋮ dropdown
  const flatRef                         = useRef<FlatList>(null);

  // ── Load chats ─────────────────────────────────────────────────────────────
  useEffect(() => {
    adminChats()
      .then(r => setChats(Array.isArray(r.data) ? r.data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // ── Open a chat ────────────────────────────────────────────────────────────
  const openChat = async (chat: Chat) => {
    setActiveChat(chat);
    setSelectedMsgs([]);
    setMsgLoading(true);
    try {
      const res = await getMessages(chat.id);
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch { } finally {
      setMsgLoading(false);
    }
  };

  const closeChat = () => {
    setActiveChat(null);
    setMessages([]);
    setSelectedMsgs([]);
    setShowMenu(false);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Chat List Actions
  // ─────────────────────────────────────────────────────────────────────────

  const toggleChatSelection = (id: string) =>
    setSelectedChats(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);

  const handleBulkDeleteChats = () => {
    if (!selectedChats.length) return;
    Alert.alert(
      'Delete Chats',
      `Permanently delete ${selectedChats.length} conversation(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(selectedChats.map(id => adminDeleteChat({ chatId: id })));
              setChats(prev => prev.filter(c => !selectedChats.includes(c.id)));
              setSelectedChats([]);
            } catch {
              Alert.alert('Error', 'Could not delete some chats.');
            }
          }
        }
      ]
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Message Actions (WhatsApp-style from ⋮ menu)
  // ─────────────────────────────────────────────────────────────────────────

  const handleClearChat = () => {
    if (!activeChat) return;
    setShowMenu(false);
    Alert.alert(
      'Clear Chat',
      'This will permanently delete all messages for everyone in this chat.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear', style: 'destructive',
          onPress: async () => {
            try {
              await adminClearChat({ chatId: activeChat.id });
              setMessages([]);
            } catch {
              Alert.alert('Error', 'Failed to clear chat.');
            }
          }
        }
      ]
    );
  };

  const handleDeleteActiveChat = () => {
    if (!activeChat) return;
    setShowMenu(false);
    Alert.alert(
      'Delete Chat',
      'Permanently delete this entire conversation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await adminDeleteChat({ chatId: activeChat.id });
              setChats(prev => prev.filter(c => c.id !== activeChat.id));
              closeChat();
            } catch {
              Alert.alert('Error', 'Failed to delete chat.');
            }
          }
        }
      ]
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Message Selection (long-press) — Admin force-deletes for everyone
  // ─────────────────────────────────────────────────────────────────────────

  const toggleMsgSelection = (id: string) =>
    setSelectedMsgs(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);

  const handleDeleteSelectedMessages = () => {
    if (!selectedMsgs.length) return;
    Alert.alert(
      `Delete ${selectedMsgs.length} Message${selectedMsgs.length > 1 ? 's' : ''}`,
      'This will mark the selected messages as deleted for everyone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(
                selectedMsgs.map(id => adminForceDeleteMessage({ messageId: id }))
              );
              // Update UI: show tombstone
              setMessages(prev =>
                prev.map(m =>
                  selectedMsgs.includes(m.id)
                    ? { ...m, deletedForEveryone: true, message: '🚫 This message was deleted' }
                    : m
                )
              );
              setSelectedMsgs([]);
            } catch {
              Alert.alert('Error', 'Failed to delete some messages.');
            }
          }
        }
      ]
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Send message
  // ─────────────────────────────────────────────────────────────────────────

  const handleSend = async () => {
    if (!text.trim() || !activeChat) return;
    const msg = text.trim();
    setText('');
    setSending(true);
    const tempMsg: Message = {
      id: Date.now().toString(),
      sender: authUser?.email ?? 'ADMIN',
      role: 'ADMIN',
      message: msg,
      createdAt: Math.floor(Date.now() / 1000),
    };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    try {
      await adminReplyChat({ chatId: activeChat.id, message: msg });
    } catch {
      Alert.alert('Error', 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  // ═════════════════════════════════════════════════════════════════════════
  // CHAT LIST VIEW
  // ═════════════════════════════════════════════════════════════════════════

  if (!activeChat) {
    return (
      <SafeAreaView style={styles.safe}>
        {/* Dynamic header — normal vs selection mode */}
        <View style={selectedChats.length > 0 ? styles.headerSelected : styles.header}>
          {selectedChats.length > 0 ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <TouchableOpacity onPress={() => setSelectedChats([])}>
                  <Ionicons name="arrow-back" size={24} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.titleSelected}>{selectedChats.length} selected</Text>
              </View>
              <TouchableOpacity onPress={handleBulkDeleteChats}>
                <Ionicons name="trash" size={22} color="#fff" />
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.title}>All Chats</Text>
          )}
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : chats.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={64} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Conversations</Text>
            <Text style={styles.emptySubtitle}>No ongoing chats between users and mentors.</Text>
          </View>
        ) : (
          <FlatList
            data={chats}
            keyExtractor={c => c.id}
            contentContainerStyle={styles.chatList}
            renderItem={({ item }) => {
              const uName = item.user_name || item.user.split('@')[0];
              const mName = item.mentor_name || item.mentor.split('@')[0];
              const isSelected = selectedChats.includes(item.id);
              return (
                <TouchableOpacity
                  style={[styles.chatItem, isSelected && styles.chatItemSelected]}
                  onPress={() => selectedChats.length > 0 ? toggleChatSelection(item.id) : openChat(item)}
                  onLongPress={() => toggleChatSelection(item.id)}
                  delayLongPress={300}
                >
                  {/* Avatar circle */}
                  <View style={[styles.avatar, isSelected && styles.avatarSelected]}>
                    {isSelected
                      ? <Ionicons name="checkmark" size={20} color="#fff" />
                      : <Text style={styles.avatarText}>{uName[0]?.toUpperCase()}</Text>
                    }
                  </View>
                  <View style={styles.chatInfo}>
                    <Text style={styles.chatName}>{uName} ↔ {mName}</Text>
                    <Text style={styles.chatLast} numberOfLines={1}>{item.last_message}</Text>
                  </View>
                  {!isSelected && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
                </TouchableOpacity>
              );
            }}
          />
        )}
      </SafeAreaView>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // MESSAGE VIEW
  // ═════════════════════════════════════════════════════════════════════════

  const actUName = activeChat.user_name || activeChat.user.split('@')[0];
  const actMName = activeChat.mentor_name || activeChat.mentor.split('@')[0];

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* ── Chat header — normal or message-selection mode ── */}
        <View style={selectedMsgs.length > 0 ? styles.headerSelected : styles.chatHeader}>
          {selectedMsgs.length > 0 ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <TouchableOpacity onPress={() => setSelectedMsgs([])}>
                  <Ionicons name="arrow-back" size={24} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.titleSelected}>{selectedMsgs.length} selected</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 18, alignItems: 'center' }}>
                <TouchableOpacity onPress={handleDeleteSelectedMessages}>
                  <Ionicons name="trash" size={22} color="#fff" />
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <TouchableOpacity onPress={closeChat} style={styles.backBtn}>
                  <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerAvatar}>
                  <Text style={styles.avatarText}>{actUName[0]?.toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chatHeaderName} numberOfLines={1}>{actUName} ↔ {actMName}</Text>
                  <Text style={styles.chatHeaderSub}>Chat Monitor · Admin View</Text>
                </View>
              </View>
              {/* ⋮ three-dots menu button */}
              <TouchableOpacity onPress={() => setShowMenu(true)} style={styles.backBtn}>
                <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* ── Three-dots dropdown modal ── */}
        <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setShowMenu(false)}>
            <View style={styles.menuBox}>
              <TouchableOpacity style={styles.menuItem} onPress={handleClearChat}>
                <Ionicons name="refresh-circle-outline" size={20} color={colors.warning} />
                <Text style={styles.menuText}>Clear Chat</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={handleDeleteActiveChat}>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
                <Text style={[styles.menuText, { color: colors.danger }]}>Delete Chat</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Modal>

        {/* ── Messages ── */}
        {msgLoading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            ref={flatRef}
            data={messages}
            keyExtractor={m => m.id}
            contentContainerStyle={styles.msgList}
            onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => {
              const isAdmin  = item.role === 'ADMIN';
              const isUser   = item.sender === activeChat.user;
              const isMine   = isAdmin; // admin is always "mine" on right
              const isSelected = selectedMsgs.includes(item.id);
              const isDeleted  = item.deletedForEveryone;

              const bubbleStyle = isMine
                ? styles.bubbleMine
                : isUser ? styles.bubbleUser : styles.bubbleMentor;

              return (
                <TouchableOpacity
                  activeOpacity={isDeleted ? 1 : 0.85}
                  onLongPress={() => !isDeleted && toggleMsgSelection(item.id)}
                  onPress={() => selectedMsgs.length > 0 && !isDeleted && toggleMsgSelection(item.id)}
                  delayLongPress={300}
                  style={[
                    styles.msgRow,
                    isMine && styles.msgRowMine,
                    isSelected && styles.msgRowSelected,
                  ]}
                >
                  <View style={[styles.bubble, bubbleStyle, isSelected && styles.bubbleSelected]}>
                    {/* Sender label */}
                    {!isDeleted && (
                      <Text style={[styles.senderLabel, isMine && styles.senderLabelMine]}>
                        {isAdmin ? 'Admin' : isUser ? actUName : actMName}
                      </Text>
                    )}

                    {/* Message text or tombstone */}
                    {isDeleted ? (
                      <View style={styles.tombstoneRow}>
                        <Ionicons name="ban-outline" size={14} color="rgba(255,255,255,0.5)" />
                        <Text style={styles.tombstoneText}>This message was deleted</Text>
                      </View>
                    ) : (
                      <Text style={styles.bubbleText}>{item.message}</Text>
                    )}

                    {/* Timestamp */}
                    <Text style={styles.bubbleTime}>{formatTime(item)}</Text>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}

        {/* ── Input bar ── */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.msgInput}
            placeholder="Send private admin reply..."
            placeholderTextColor={colors.textMuted}
            value={text}
            onChangeText={setText}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim() || sending}
          >
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// STYLES
// ═════════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },

  // ── Headers ──────────────────────────────────────────────────────────────
  header: {
    padding: spacing.md, paddingTop: spacing.lg,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headerSelected: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.md, paddingTop: spacing.lg,
    backgroundColor: colors.primary,
  },
  title: { ...typography.h2 },
  titleSelected: { color: '#fff', fontSize: 20, fontWeight: '700' },

  // ── Chat list ─────────────────────────────────────────────────────────────
  chatList: { padding: spacing.sm },
  chatItem: {
    flexDirection: 'row', alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  chatItemSelected: { backgroundColor: 'rgba(74,144,255,0.12)' },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    marginRight: 12,
  },
  avatarSelected: { backgroundColor: colors.primary },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  chatInfo: { flex: 1, gap: 3 },
  chatName: { ...typography.h4 },
  chatLast: { ...typography.small, color: colors.textMuted },

  // ── Empty ─────────────────────────────────────────────────────────────────
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyTitle: { ...typography.h3 },
  emptySubtitle: { ...typography.bodySecondary },

  // ── Active chat header ─────────────────────────────────────────────────────
  chatHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.md,
    borderBottomWidth: 1, borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  backBtn: { padding: 8 },
  chatHeaderName: { ...typography.h4 },
  chatHeaderSub: { fontSize: 11, color: colors.textMuted, marginTop: 1 },

  // ── Three-dots modal ───────────────────────────────────────────────────────
  modalOverlay: { flex: 1, backgroundColor: 'transparent' },
  menuBox: {
    position: 'absolute', top: 58, right: 8,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    elevation: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 6,
    minWidth: 170, overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 14,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  menuText: { color: colors.text, fontSize: 15, fontWeight: '500' },

  // ── Messages ───────────────────────────────────────────────────────────────
  msgList: { padding: spacing.md, gap: 6, paddingBottom: 16 },
  msgRow: { alignItems: 'flex-start', marginVertical: 2 },
  msgRowMine: { alignItems: 'flex-end' },
  msgRowSelected: { backgroundColor: 'rgba(74,144,255,0.1)', borderRadius: 8 },
  bubble: {
    maxWidth: '78%', borderRadius: 18, padding: 12, paddingBottom: 8,
  },
  bubbleMine:    { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleUser:    { backgroundColor: colors.chatBubbleUser ?? '#2a2a40', borderBottomLeftRadius: 4 },
  bubbleMentor:  { backgroundColor: colors.chatBubbleOther ?? '#1e1e32', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  bubbleSelected: { opacity: 0.75 },
  senderLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.65)', marginBottom: 3 },
  senderLabelMine: { alignSelf: 'flex-end' },
  bubbleText: { color: '#fff', fontSize: 15, lineHeight: 21 },
  bubbleTime: { color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 4, alignSelf: 'flex-end' },

  // Tombstone (deleted message)
  tombstoneRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tombstoneText: { color: 'rgba(255,255,255,0.45)', fontSize: 14, fontStyle: 'italic' },

  // ── Input bar ──────────────────────────────────────────────────────────────
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    padding: spacing.sm,
    borderTopWidth: 1, borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  msgInput: {
    flex: 1, backgroundColor: colors.card, borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10,
    color: colors.text, fontSize: 15, maxHeight: 100,
    borderWidth: 1, borderColor: colors.border,
  },
  sendBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: colors.border },
});
