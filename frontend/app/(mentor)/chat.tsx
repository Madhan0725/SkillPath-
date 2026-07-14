import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView,
  Platform, ActivityIndicator} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mentorChats, getMessages, sendMessage } from '../../src/api/api';
import { useAuth } from '../../src/context/AuthContext';
import { useLocalSearchParams } from 'expo-router';
import { colors, spacing, radius, typography } from '../../src/theme/darkTheme';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Chat { id: string; other_name: string; last_message: string; unread: number; }
interface Message { id: string; sender: string; message: string; timestamp: string; }

export default function ChatScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ openStudentId?: string }>();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [msgLoading, setMsgLoading] = useState(false);
  const flatRef = useRef<FlatList>(null);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    const fetchList = async () => {
      try {
        const r = await mentorChats();
        const loaded = Array.isArray(r.data) ? r.data : [];
        setChats(loaded);
        // Process deep link on first load only
        if (params.openStudentId && !activeChat && chats.length === 0) {
          const targets = loaded.filter((c: any) => c.other_email === params.openStudentId || c.user === params.openStudentId);
          if (targets.length > 0) {
            const bestTarget = targets.find(t => t.last_message && t.last_message !== 'No messages yet') || targets[0];
            openChat(bestTarget);
          }
        }
      } catch {} finally {
        setLoading(false);
      }
    };

    if (!activeChat) {
      fetchList();
      interval = setInterval(fetchList, 4000); // UI polls every 4s for new chats/messages
    }

    return () => clearInterval(interval);
  }, [activeChat, params.openStudentId]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (activeChat) {
      const pollMessages = async () => {
        try {
          const res = await getMessages(activeChat.id);
          setMessages(Array.isArray(res.data) ? res.data : []);
        } catch {}
      };
      interval = setInterval(pollMessages, 3000); // UI polls active thread every 3s
    }
    return () => clearInterval(interval);
  }, [activeChat?.id]);

  const openChat = async (chat: Chat) => {
    setActiveChat(chat);
    setMsgLoading(true);
    try {
      const res = await getMessages(chat.id);
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch { } finally {
      setMsgLoading(false);
    }
  };

  const handleSend = async () => {
    if (!text.trim() || !activeChat) return;
    const msg = text.trim();
    setText('');
    setSending(true);
    const tempMsg: Message = { id: Date.now().toString(), sender: user?.email ?? '', message: msg, timestamp: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    try {
      await sendMessage({ chat_id: activeChat.id, message: msg });
    } catch { } finally {
      setSending(false);
    }
  };

  const isMe = (sender: string) => sender === user?.email;

  // Chat List View
  if (!activeChat) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>Messages</Text>
        </View>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : chats.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="chatbubbles-outline" size={64} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No Conversations</Text>
            <Text style={styles.emptySubtitle}>Your mentor chats will appear here</Text>
          </View>
        ) : (
          <FlatList
            data={chats}
            keyExtractor={c => c.id}
            contentContainerStyle={styles.chatList}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.chatItem} onPress={() => openChat(item)}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(item.other_name ?? '?')[0]?.toUpperCase() ?? '?'}</Text>
                </View>
                <View style={styles.chatInfo}>
                  <Text style={styles.chatName}>{item.other_name}</Text>
                  <Text style={styles.chatLast} numberOfLines={1}>{item.last_message}</Text>
                </View>
                {item.unread > 0 && (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadText}>{item.unread}</Text>
                  </View>
                )}
              </TouchableOpacity>
            )}
          />
        )}
      </SafeAreaView>
    );
  }

  // Message View
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
        {/* Chat Header */}
        <View style={styles.chatHeader}>
          <TouchableOpacity onPress={() => setActiveChat(null)} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.avatarSm}>
            <Text style={styles.avatarSmText}>{(activeChat.other_name ?? '?')[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <Text style={styles.chatHeaderName}>{activeChat.other_name}</Text>
        </View>

        {/* Messages */}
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
              const mine = isMe(item.sender);
              return (
                <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                    <Text style={styles.bubbleText}>{item.message}</Text>
                    <Text style={styles.bubbleTime}>
                      {new Date(String(item.timestamp).length === 10 ? Number(item.timestamp) * 1000 : item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        )}

        {/* Input */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.msgInput}
            placeholder="Type a message..."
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
            <Ionicons name="send" size={18} color={colors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.md, paddingTop: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { ...typography.h2 },
  chatList: { padding: spacing.sm },
  chatItem: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md,
    gap: 12, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 18, fontWeight: '700' },
  chatInfo: { flex: 1 },
  chatName: { ...typography.h4, marginBottom: 3 },
  chatLast: { ...typography.small },
  unreadBadge: {
    backgroundColor: colors.primary, borderRadius: radius.full,
    minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6,
  },
  unreadText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyTitle: { ...typography.h3 },
  emptySubtitle: { ...typography.bodySecondary },
  chatHeader: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: 12,
    borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface,
  },
  backBtn: { padding: 4 },
  avatarSm: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarSmText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  chatHeaderName: { ...typography.h4 },
  msgList: { padding: spacing.md, gap: 8, paddingBottom: 12 },
  msgRow: { alignItems: 'flex-start' },
  msgRowMine: { alignItems: 'flex-end' },
  senderLabel: { fontSize: 10, color: 'rgba(255,255,255,0.7)', marginBottom: 2 },
  bubble: {
    maxWidth: '82%', borderRadius: 16, padding: 10,
    paddingBottom: 6,
  },
  bubbleMine: { backgroundColor: '#005c4b', borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: '#202c33', borderBottomLeftRadius: 4 },
  bubbleText: { color: colors.white, fontSize: 15, lineHeight: 21 },
  bubbleTime: { color: 'rgba(255,255,255,0.55)', fontSize: 11, marginTop: 4, alignSelf: 'flex-end' },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: spacing.sm,
    borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface,
  },
  msgInput: {
    flex: 1, backgroundColor: colors.card, borderRadius: 20, paddingHorizontal: 16,
    paddingVertical: 10, color: colors.text, fontSize: 15, maxHeight: 100,
    borderWidth: 1, borderColor: colors.border,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: colors.border },
});
