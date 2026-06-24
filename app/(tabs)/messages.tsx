import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Badge, Button } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

type DbMessage = {
  id: string;
  user_id: string | null;
  from_name: string;
  subject: string;
  body: string;
  read: boolean;
  allow_replies: boolean;
  ticket_id: string | null;
  type: string | null;
  archived: boolean;
  created_at: string;
};

type DbReply = {
  id: string;
  message_id: string;
  from_user_id: string;
  from_name: string;
  body: string;
  created_at: string;
  profiles: { role: string } | null;
};

type FilterTab = 'all' | 'new' | 'responded' | 'archived';
type DateFilter = 'this_month' | 'all_time';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const BG = COLORS.NAVY;
const CARD = 'transparent';
const BORDER = `${COLORS.LIME}33`;
const MUTED = '#8ba3bc';
const DC = { backgroundColor: CARD, borderColor: BORDER } as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function MessagesScreen() {
  const { session, profile } = useAuth();
  const router = useRouter();

  const [messages, setMessages] = useState<DbMessage[]>([]);
  const [replies, setReplies] = useState<DbReply[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all_time');

  // ─── Data fetching ──────────────────────────────────────────────────────

  const fetchMessages = useCallback(async () => {
    if (!session?.user) return;
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(`user_id.eq.${session.user.id},user_id.is.null`)
      .order('created_at', { ascending: false });
    if (data) {
      const msgs = data as DbMessage[];
      setMessages(msgs);
      // Fetch replies for all messages
      const ids = msgs.map(m => m.id);
      if (ids.length) {
        const { data: repData } = await supabase
          .from('message_replies')
          .select('*, profiles(role)')
          .in('message_id', ids)
          .order('created_at', { ascending: true });
        if (repData) setReplies(repData as DbReply[]);
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, [session?.user?.id]);

  useFocusEffect(useCallback(() => { fetchMessages(); }, [fetchMessages]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMessages();
  }, [fetchMessages]);

  // ─── Actions ────────────────────────────────────────────────────────────

  const markAsRead = async (msgId: string) => {
    await supabase.from('messages').update({ read: true }).eq('id', msgId);
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, read: true } : m));
  };

  const markAllRead = async () => {
    if (!session?.user) return;
    const unreadIds = messages.filter(m => !m.read && m.user_id !== null).map(m => m.id);
    if (!unreadIds.length) return;
    await supabase.from('messages').update({ read: true }).in('id', unreadIds);
    setMessages(prev => prev.map(m => unreadIds.includes(m.id) ? { ...m, read: true } : m));
  };

  const archiveMessage = async (msgId: string) => {
    await supabase.from('messages').update({ archived: true }).eq('id', msgId);
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, archived: true } : m));
    if (expandedId === msgId) setExpandedId(null);
  };

  const handleTap = async (msg: DbMessage) => {
    if (expandedId === msg.id) {
      setExpandedId(null);
      setReplyingTo(null);
      setReplyText('');
      return;
    }
    setExpandedId(msg.id);
    if (!msg.read && msg.user_id !== null) {
      await markAsRead(msg.id);
    }
  };

  const sendReply = async (msgId: string) => {
    if (!replyText.trim() || !session?.user) return;
    const { data, error } = await supabase
      .from('message_replies')
      .insert({
        message_id: msgId,
        from_user_id: session.user.id,
        from_name: profile?.name ?? 'User',
        body: replyText.trim(),
      })
      .select('*, profiles(role)')
      .single();
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    if (data) setReplies(prev => [...prev, data as DbReply]);
    setReplyText('');
    setReplyingTo(null);
  };

  // ─── Filtering ──────────────────────────────────────────────────────────

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const visible = messages.filter(m => {
    if (filterTab === 'archived') return m.archived === true;
    if (m.archived) return false;
    if (dateFilter === 'this_month' && new Date(m.created_at) < startOfMonth) return false;
    const msgReplies = replies.filter(r => r.message_id === m.id);
    if (filterTab === 'new') return !m.read && msgReplies.length === 0;
    if (filterTab === 'responded') return m.read || msgReplies.length > 0;
    return true;
  });

  const unreadCount = messages.filter(m => !m.read && m.user_id !== null && !m.archived).length;

  // ─── Render helpers ─────────────────────────────────────────────────────

  const renderMessage = (msg: DbMessage) => {
    const isExpanded = expandedId === msg.id;
    const msgReplies = replies.filter(r => r.message_id === msg.id);
    const isBroadcast = msg.user_id === null;
    const isTicketReply = !!msg.ticket_id || msg.type === 'ticket_reply';
    const canReply = msg.allow_replies !== false && !isBroadcast;
    const isReplying = replyingTo === msg.id;

    return (
      <TouchableOpacity
        key={msg.id}
        activeOpacity={0.75}
        onPress={() => handleTap(msg)}
        style={[styles.msgCard, DC]}
      >
        {/* Unread dot row */}
        <View style={styles.msgTop}>
          <View style={[styles.unreadDot, msg.read && styles.unreadDotRead]} />
          <View style={styles.msgTopContent}>
            <View style={styles.msgTitleRow}>
              <Text
                style={[styles.msgSubject, msg.read && styles.msgSubjectRead]}
                numberOfLines={isExpanded ? undefined : 1}
              >
                {msg.subject}
              </Text>
              <View style={styles.msgPills}>
                {isTicketReply && (
                  <View style={styles.ticketPill}>
                    <Text style={styles.ticketPillText}>Ticket Reply</Text>
                  </View>
                )}
                {isBroadcast && (
                  <View style={styles.broadcastPill}>
                    <Text style={styles.broadcastPillText}>Broadcast</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Collapsed: single line with sender + date */}
            {!isExpanded && (
              <Text style={styles.msgMeta} numberOfLines={1}>
                {msg.from_name}
                {'  ·  '}
                {timeAgo(msg.created_at)}
                {!msg.read ? '  ·  Unread' : ''}
              </Text>
            )}

            {/* Unread: show 2-line body preview when collapsed */}
            {!isExpanded && !msg.read && (
              <Text style={styles.msgPreview} numberOfLines={2}>
                {msg.body}
              </Text>
            )}
          </View>
          <Icons.chevr color={isExpanded ? COLORS.LIME : `${COLORS.WHITE}33`} size={12} />
        </View>

        {/* Expanded content */}
        {isExpanded && (
          <View style={styles.expandedContent}>
            <View style={styles.expandedMeta}>
              <Text style={styles.expandedFrom}>{msg.from_name}</Text>
              <Text style={styles.expandedDate}>{formatDate(msg.created_at)}</Text>
            </View>

            <Text style={styles.expandedBody}>{msg.body}</Text>

            {/* Reply thread */}
            {msgReplies.length > 0 && (
              <View style={styles.replyThread}>
                {msgReplies.map(reply => {
                  const isAdmin = reply.profiles?.role === 'admin';
                  return (
                    <View key={reply.id} style={[styles.replyBubble, isAdmin ? styles.replyBubbleAdmin : styles.replyBubbleUser]}>
                      <Text style={styles.replyBubbleSender}>{reply.from_name}</Text>
                      <Text style={styles.replyBubbleBody}>{reply.body}</Text>
                      <Text style={styles.replyBubbleTime}>{timeAgo(reply.created_at)}</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Reply input */}
            {canReply && (
              isReplying ? (
                <View style={styles.replyBox}>
                  <TextInput
                    value={replyText}
                    onChangeText={setReplyText}
                    placeholder="Type your reply..."
                    placeholderTextColor={MUTED}
                    style={styles.replyInput}
                    multiline
                    autoFocus
                  />
                  <View style={styles.replyActions}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onPress={() => { setReplyingTo(null); setReplyText(''); }}
                      style={{ borderColor: BORDER }}
                    >
                      <Text style={{ color: MUTED, fontSize: 12, fontWeight: '600' }}>Cancel</Text>
                    </Button>
                    <Button size="sm" onPress={() => sendReply(msg.id)} disabled={!replyText.trim()}>
                      <Icons.send color={COLORS.NAVY} size={11} />
                      {'  '}Send
                    </Button>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setReplyingTo(msg.id)}
                  style={styles.replyTrigger}
                  activeOpacity={0.7}
                >
                  <Icons.send color={COLORS.LIME} size={12} />
                  <Text style={styles.replyTriggerText}>Reply</Text>
                </TouchableOpacity>
              )
            )}

            {/* Archive button (visible on expanded read messages) */}
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Archive Message', 'This message will be hidden from your inbox.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Archive', style: 'destructive', onPress: () => archiveMessage(msg.id) },
                ])
              }
              style={styles.archiveBtn}
              activeOpacity={0.7}
            >
              <Icons.trash color={MUTED} size={12} />
              <Text style={styles.archiveBtnText}>Archive</Text>
            </TouchableOpacity>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  // ─── JSX ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backCircle} activeOpacity={0.7}>
              <Icons.arrowl color={COLORS.WHITE} size={15} />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Messages</Text>
              {unreadCount > 0 && (
                <Text style={styles.headerSub}>{unreadCount} unread</Text>
              )}
            </View>
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllRead} style={styles.markAllBtn} activeOpacity={0.7}>
              <Icons.check color={COLORS.LIME} size={13} />
              <Text style={styles.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filter row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterRow}
        >
          {(['all', 'new', 'responded', 'archived'] as FilterTab[]).map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => setFilterTab(tab)}
              style={[styles.filterTab, filterTab === tab && styles.filterTabActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.filterTabText, filterTab === tab && styles.filterTabTextActive]}>
                {tab === 'all' ? 'All' : tab === 'new' ? 'New' : tab === 'responded' ? 'Responded' : 'Archived'}
              </Text>
            </TouchableOpacity>
          ))}
          <View style={styles.filterDivider} />
          {(['this_month', 'all_time'] as DateFilter[]).map(df => (
            <TouchableOpacity
              key={df}
              onPress={() => setDateFilter(df)}
              style={[styles.datePill, dateFilter === df && styles.datePillActive]}
              activeOpacity={0.7}
            >
              <Text style={[styles.datePillText, dateFilter === df && styles.datePillTextActive]}>
                {df === 'this_month' ? 'This Month' : 'All Time'}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.LIME} />}
          keyboardShouldPersistTaps="handled"
        >
          {loading && (
            <Text style={styles.emptyText}>Loading messages…</Text>
          )}

          {!loading && visible.length === 0 && (
            <View style={styles.emptyState}>
              <Icons.msg color={MUTED} size={38} />
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptyBody}>
                You'll hear from us here when your jobs update.
              </Text>
            </View>
          )}

          {visible.map(msg => renderMessage(msg))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.WHITE,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 12,
    color: MUTED,
    marginTop: 2,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: `${COLORS.LIME}18`,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.LIME,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 6,
  },
  filterDivider: {
    width: 1,
    height: 20,
    backgroundColor: BORDER,
    marginHorizontal: 4,
  },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
  },
  filterTabActive: {
    backgroundColor: COLORS.LIME,
    borderColor: COLORS.LIME,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
  },
  filterTabTextActive: {
    color: COLORS.NAVY,
  },
  datePills: {
    flexDirection: 'row',
    gap: 4,
  },
  datePill: {
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
  },
  datePillActive: {
    borderColor: COLORS.LIME,
  },
  datePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: MUTED,
  },
  datePillTextActive: {
    color: COLORS.LIME,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  msgCard: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 14,
  },
  msgTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.LIME,
    marginTop: 5,
    flexShrink: 0,
  },
  unreadDotRead: {
    backgroundColor: 'transparent',
  },
  msgTopContent: {
    flex: 1,
    gap: 3,
  },
  msgTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  msgSubject: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.WHITE,
    flexShrink: 1,
  },
  msgSubjectRead: {
    fontWeight: '500',
    color: `${COLORS.WHITE}99`,
  },
  msgPills: {
    flexDirection: 'row',
    gap: 4,
  },
  ticketPill: {
    backgroundColor: '#3730a330',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 10,
  },
  ticketPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#818cf8',
  },
  broadcastPill: {
    backgroundColor: '#0891b230',
    paddingVertical: 2,
    paddingHorizontal: 7,
    borderRadius: 10,
  },
  broadcastPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#38bdf8',
  },
  msgMeta: {
    fontSize: 12,
    color: MUTED,
  },
  msgPreview: {
    fontSize: 13,
    color: `${COLORS.WHITE}88`,
    lineHeight: 18,
    marginTop: 2,
  },

  // Expanded
  expandedContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    gap: 10,
  },
  expandedMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  expandedFrom: {
    fontSize: 13,
    fontWeight: '600',
    color: MUTED,
  },
  expandedDate: {
    fontSize: 12,
    color: MUTED,
  },
  expandedBody: {
    fontSize: 14,
    color: COLORS.WHITE,
    lineHeight: 21,
  },

  // Reply thread
  replyThread: {
    gap: 8,
    marginTop: 4,
  },
  replyBubble: {
    padding: 10,
    borderRadius: 10,
    gap: 3,
  },
  replyBubbleAdmin: {
    backgroundColor: `${COLORS.LIME}18`,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}33`,
    alignSelf: 'flex-start',
    maxWidth: '85%',
  },
  replyBubbleUser: {
    backgroundColor: COLORS.NAVM,
    borderWidth: 1,
    borderColor: '#2a4f7a',
    alignSelf: 'flex-end',
    maxWidth: '85%',
  },
  replyBubbleSender: {
    fontSize: 11,
    fontWeight: '700',
    color: MUTED,
  },
  replyBubbleBody: {
    fontSize: 13,
    color: COLORS.WHITE,
    lineHeight: 18,
  },
  replyBubbleTime: {
    fontSize: 11,
    color: MUTED,
    marginTop: 2,
  },

  // Reply input
  replyBox: {
    gap: 8,
  },
  replyInput: {
    backgroundColor: COLORS.NAVY,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 11,
    color: COLORS.WHITE,
    fontSize: 13,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  replyActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  replyTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: `${COLORS.LIME}18`,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}33`,
  },
  replyTriggerText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.LIME,
  },

  // Archive
  archiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-end',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER,
  },
  archiveBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: MUTED,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.WHITE,
  },
  emptyBody: {
    fontSize: 14,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 260,
  },
  emptyText: {
    textAlign: 'center',
    color: MUTED,
    paddingVertical: 40,
    fontSize: 14,
  },
});
