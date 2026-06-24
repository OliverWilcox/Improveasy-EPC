import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Badge, Button, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';
import { useAuth } from '../../src/context/AuthContext';

type TicketMessage = { id: string; from_name: string; body: string; created_at: string };
type TicketReply   = { id: string; message_id: string; from_name: string; body: string; created_at: string; profiles: { role: string } | null };

type Ticket = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  created_at: string;
  profiles?: { name: string; email: string; business: string };
};

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  open:        { label: 'Open',        color: '#d97706', bg: '#fffbeb' },
  in_progress: { label: 'In Progress', color: '#0891b2', bg: '#ecfeff' },
  resolved:    { label: 'Resolved',    color: COLORS.LIME, bg: `${COLORS.LIME}20` },
};

const CATEGORY_COLORS: Record<string, string> = {
  'Commission':  COLORS.LIME,
  'Job Issue':   '#0891b2',
  'Technical':   '#7c3aed',
  'Account':     '#d97706',
  'Other':       '#5a7a9a',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function AdminTicketsScreen() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [saving, setSaving] = useState(false);
  const [conversation, setConversation] = useState<{ msg: TicketMessage; replies: TicketReply[] }[]>([]);

  const fetchConversation = useCallback(async (ticketId: string) => {
    const { data: msgs } = await supabase
      .from('messages')
      .select('id, from_name, body, created_at')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });
    if (!msgs?.length) { setConversation([]); return; }
    const { data: replies } = await supabase
      .from('message_replies')
      .select('*, profiles(role)')
      .in('message_id', msgs.map((m: TicketMessage) => m.id))
      .order('created_at', { ascending: true });
    setConversation(msgs.map((msg: TicketMessage) => ({
      msg,
      replies: (replies ?? []).filter((r: TicketReply) => r.message_id === msg.id),
    })));
  }, []);

  useEffect(() => {
    if (selected) fetchConversation(selected.id);
    else setConversation([]);
  }, [selected?.id]);

  const fetchTickets = async () => {
    const { data } = await supabase
      .from('support_tickets')
      .select('*, profiles(name, email, business)')
      .order('created_at', { ascending: false });
    if (data) setTickets(data as Ticket[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchTickets(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchTickets(); };

  const updateStatus = async (status: Ticket['status']) => {
    if (!selected) return;
    setSaving(true);
    const { error } = await supabase
      .from('support_tickets')
      .update({ status })
      .eq('id', selected.id);
    setSaving(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setTickets(prev => prev.map(t => t.id === selected.id ? { ...t, status } : t));
    setSelected(prev => prev ? { ...prev, status } : null);
  };

  const sendReply = async () => {
    if (!selected || !replyText.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('messages').insert({
      user_id: selected.user_id,
      from_name: user?.name ?? 'Improveasy Support',
      subject: `Re: ${selected.title}`,
      body: replyText.trim(),
      read: false,
      allow_replies: true,
      type: 'ticket_reply',
      ticket_id: selected.id,
    });
    setSaving(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setReplyText('');
    await fetchConversation(selected.id);
    if (selected.status === 'open') {
      await updateStatus('in_progress');
    }
    Alert.alert('Sent', 'Reply sent — user will see it in their Messages.');
  };

  const open       = tickets.filter(t => t.status === 'open');
  const inProgress = tickets.filter(t => t.status === 'in_progress');
  const resolved   = tickets.filter(t => t.status === 'resolved');

  // ── Detail view ────────────────────────────────────────────
  if (selected) {
    const s = STATUS_MAP[selected.status];
    const catColor = CATEGORY_COLORS[selected.category] ?? '#5a7a9a';
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => { setSelected(null); setReplyText(''); }} style={styles.backBtn}>
            <Icons.arrowl color={COLORS.LIME} size={16} />
            <Text style={styles.backText}>Back to Tickets</Text>
          </TouchableOpacity>

          {/* Ticket info */}
          <Card style={styles.detailCard}>
            <View style={styles.detailHeaderRow}>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Badge label={selected.category} color={catColor} bg={`${catColor}18`} />
                  <Badge label={s.label} color={s.color} bg={s.bg} />
                </View>
                <Text style={styles.detailTitle}>{selected.title}</Text>
                <Text style={styles.detailMeta}>{timeAgo(selected.created_at)} · {formatDate(selected.created_at)}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.detailSectionLabel}>From</Text>
            <Text style={styles.detailValue}>{selected.profiles?.name ?? '—'}</Text>
            <Text style={styles.detailSubValue}>{selected.profiles?.business}</Text>
            <Text style={styles.detailSubValue}>{selected.profiles?.email}</Text>

            <View style={styles.divider} />

            <Text style={styles.detailSectionLabel}>Description</Text>
            <Text style={styles.detailDescription}>{selected.description}</Text>
          </Card>

          {/* Conversation thread */}
          {conversation.length > 0 && (
            <Card style={styles.convoCard}>
              <Text style={styles.convoTitle}>Conversation</Text>
              {conversation.map(({ msg, replies }) => (
                <View key={msg.id} style={styles.convoThread}>
                  {/* Admin message bubble */}
                  <View style={styles.convoAdminBubble}>
                    <View style={styles.convoAdminHeader}>
                      <Icons.shield color="#6366f1" size={11} />
                      <Text style={styles.convoAdminName}>{msg.from_name}</Text>
                      <Text style={styles.convoTime}>{timeAgo(msg.created_at)}</Text>
                    </View>
                    <Text style={styles.convoAdminBody}>{msg.body}</Text>
                  </View>

                  {/* User replies */}
                  {replies.map(reply => (
                    <View key={reply.id} style={styles.convoUserBubble}>
                      <View style={styles.convoUserHeader}>
                        <Icons.users color={COLORS.NAVY} size={11} />
                        <Text style={styles.convoUserName}>{reply.from_name}</Text>
                        <Text style={styles.convoTime}>{timeAgo(reply.created_at)}</Text>
                      </View>
                      <Text style={styles.convoUserBody}>{reply.body}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </Card>
          )}

          {/* Status controls */}
          <Card style={styles.statusCard}>
            <Text style={styles.statusCardTitle}>Update Status</Text>
            <View style={styles.statusBtns}>
              {(['open', 'in_progress', 'resolved'] as Ticket['status'][]).map(st => {
                const sm = STATUS_MAP[st];
                const active = selected.status === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => updateStatus(st)}
                    disabled={active || saving}
                    activeOpacity={0.7}
                    style={[styles.statusBtn, active && { backgroundColor: sm.bg, borderColor: sm.color }]}
                  >
                    <Text style={[styles.statusBtnText, { color: active ? sm.color : '#5a7a9a' }]}>{sm.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Reply */}
          <Card style={styles.replyCard}>
            <Text style={styles.replyCardTitle}>Reply to User</Text>
            <Text style={styles.replyCardSub}>Your reply will appear in the user's Messages on their dashboard.</Text>
            <TextInput
              value={replyText}
              onChangeText={setReplyText}
              placeholder="Type your reply…"
              placeholderTextColor={'#5a7a9a'}
              multiline
              style={styles.replyInput}
            />
            <Button onPress={sendReply} full disabled={saving || !replyText.trim()}>
              Send Reply
            </Button>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── List view ──────────────────────────────────────────────
  const TicketRow = ({ ticket }: { ticket: Ticket }) => {
    const s = STATUS_MAP[ticket.status];
    const catColor = CATEGORY_COLORS[ticket.category] ?? '#5a7a9a';
    return (
      <TouchableOpacity onPress={() => { setSelected(ticket); setReplyText(''); }} activeOpacity={0.75}>
        <View style={styles.ticketRow}>
          <View style={styles.ticketAvatar}>
            <Text style={styles.ticketAvatarText}>{(ticket.profiles?.name ?? '?')[0]}</Text>
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.ticketTitle} numberOfLines={1}>{ticket.title}</Text>
            <Text style={styles.ticketUser}>{ticket.profiles?.name} · {ticket.profiles?.business}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Badge label={ticket.category} color={catColor} bg={`${catColor}18`} />
            </View>
          </View>
          <View style={styles.ticketRight}>
            <Badge label={s.label} color={s.color} bg={s.bg} />
            <Text style={styles.ticketDate}>{timeAgo(ticket.created_at)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const Section = ({ title, items }: { title: string; items: Ticket[] }) => (
    <>
      <Text style={styles.sectionTitle}>{title} ({items.length})</Text>
      <Card style={styles.listCard}>
        {items.length === 0
          ? <Text style={styles.emptyText}>None.</Text>
          : items.map((t, i) => (
            <View key={t.id} style={i > 0 ? styles.rowBorder : undefined}>
              <TicketRow ticket={t} />
            </View>
          ))
        }
      </Card>
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.statsRow}>
          <Stat icon={<Icons.bell color="#d97706" />}    label="Open"        value={open.length}       accent="#d97706" style={{ flex: 1 }} />
          <Stat icon={<Icons.clock color="#0891b2" />}   label="In Progress" value={inProgress.length}  accent="#0891b2" style={{ flex: 1 }} />
        </View>
        <View style={styles.statsRow}>
          <Stat icon={<Icons.chkcirc color={COLORS.LIME} />} label="Resolved"    value={resolved.length}   accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.file color={COLORS.NAVY} />} label="Total"      value={tickets.length}    accent={COLORS.NAVY} style={{ flex: 1 }} />
        </View>

        {loading && <Text style={styles.emptyText}>Loading…</Text>}

        {open.length > 0 && <Section title="Open" items={open} />}
        {inProgress.length > 0 && <Section title="In Progress" items={inProgress} />}
        <Section title="Resolved" items={resolved} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  statsRow: { flexDirection: 'row', gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, marginTop: 4 },
  listCard: { overflow: 'hidden' },
  rowBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  emptyText: { padding: 20, textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13 },

  ticketRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  ticketAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  ticketAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 15 },
  ticketTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  ticketUser: { fontSize: 12, color: '#8ba3bc' },
  ticketRight: { alignItems: 'flex-end', gap: 4 },
  ticketDate: { fontSize: 10, color: '#5a7a9a' },

  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  backText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },

  detailCard: { padding: 20, gap: 0 },
  detailHeaderRow: { flexDirection: 'row', marginBottom: 16 },
  detailTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  detailMeta: { fontSize: 11, color: '#8ba3bc' },
  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 14 },
  detailSectionLabel: { fontSize: 10, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  detailValue: { fontSize: 14, fontWeight: '700', color: COLORS.WHITE },
  detailSubValue: { fontSize: 12, color: '#8ba3bc', marginTop: 1 },
  detailDescription: { fontSize: 13, color: '#8ba3bc', lineHeight: 20 },

  statusCard: { padding: 18, gap: 12 },
  statusCardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  statusBtns: { flexDirection: 'row', gap: 8 },
  statusBtn: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center' },
  statusBtnText: { fontSize: 12, fontWeight: '700' },

  replyCard: { padding: 18, gap: 12 },
  replyCardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  replyCardSub: { fontSize: 12, color: '#8ba3bc', marginTop: -4 },
  replyInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 10, padding: 12, fontSize: 13, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)', minHeight: 100, textAlignVertical: 'top' },

  convoCard: { padding: 18, gap: 14 },
  convoTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  convoThread: { gap: 8 },
  convoAdminBubble: { backgroundColor: `${COLORS.LIME}12`, borderRadius: 10, padding: 12, borderLeftWidth: 3, borderLeftColor: COLORS.LIME },
  convoAdminHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  convoAdminName: { fontSize: 11, fontWeight: '700', color: COLORS.LIME, flex: 1 },
  convoAdminBody: { fontSize: 13, color: COLORS.WHITE, lineHeight: 19 },
  convoUserBubble: { backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10, padding: 12, marginLeft: 16, borderLeftWidth: 3, borderLeftColor: `${COLORS.WHITE}33` },
  convoUserHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 5 },
  convoUserName: { fontSize: 11, fontWeight: '700', color: '#8ba3bc', flex: 1 },
  convoUserBody: { fontSize: 13, color: COLORS.WHITE, lineHeight: 19 },
  convoTime: { fontSize: 10, color: '#5a7a9a' },
});
