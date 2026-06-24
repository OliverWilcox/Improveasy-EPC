import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, RefreshControl, TouchableOpacity, Modal, Alert, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Badge, Stat, Button } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';
import { sendEmail } from '../../src/services/email';
import { useAuth } from '../../src/context/AuthContext';

type DbMessage = { id: string; from_name: string; subject: string; body: string; created_at: string };
type DbReply = { id: string; message_id: string; from_user_id: string; from_name: string; body: string; created_at: string; profiles: { role: string } | null };

type UserProfile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  business: string;
  role: string;
  status: string;
  created_at: string;
  job_count?: number;
  total_commission?: number;
};

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  approved:  { label: 'Approved',  color: COLORS.LIME, bg: `${COLORS.LIME}20` },
  pending:   { label: 'Pending',   color: '#d97706', bg: '#fffbeb' },
  declined:  { label: 'Declined',  color: '#dc2626', bg: '#fef2f2' },
  suspended: { label: 'Suspended', color: '#7c3aed', bg: '#f5f3ff' },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminUsersScreen() {
  const { session, user: adminUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sending, setSending] = useState(false);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('');
  const [newAdminBusiness, setNewAdminBusiness] = useState('');
  const [newAdminShowPwd, setNewAdminShowPwd] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [msgAllowReplies, setMsgAllowReplies] = useState(true);
  const [broadcastAllowReplies, setBroadcastAllowReplies] = useState(true);
  const [msgHistory, setMsgHistory] = useState<DbMessage[]>([]);
  const [msgHistoryReplies, setMsgHistoryReplies] = useState<DbReply[]>([]);
  const [historyReplyingTo, setHistoryReplyingTo] = useState<string | null>(null);
  const [historyReplyText, setHistoryReplyText] = useState('');
  const [suspending, setSuspending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = async () => {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .neq('role', 'admin')
      .order('created_at', { ascending: false });

    if (!profiles) { setLoading(false); setRefreshing(false); return; }

    const { data: jobs } = await supabase
      .from('jobs')
      .select('user_id, commission');

    const jobMap: Record<string, { count: number; commission: number }> = {};
    (jobs || []).forEach((j: any) => {
      if (!jobMap[j.user_id]) jobMap[j.user_id] = { count: 0, commission: 0 };
      jobMap[j.user_id].count += 1;
      jobMap[j.user_id].commission += j.commission;
    });

    setUsers(profiles.map(p => ({
      ...p,
      job_count: jobMap[p.id]?.count ?? 0,
      total_commission: jobMap[p.id]?.commission ?? 0,
    })));
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchUsers(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchUsers(); };

  useEffect(() => {
    if (!selectedUser) return;
    setMsgHistory([]);
    setMsgHistoryReplies([]);
    setHistoryReplyingTo(null);
    setHistoryReplyText('');
    (async () => {
      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('user_id', selectedUser.id)
        .order('created_at', { ascending: false });
      if (!msgs?.length) return;
      setMsgHistory(msgs as DbMessage[]);
      const { data: repls } = await supabase
        .from('message_replies')
        .select('*, profiles(role)')
        .in('message_id', msgs.map((m: any) => m.id))
        .order('created_at', { ascending: true });
      if (repls) setMsgHistoryReplies(repls as DbReply[]);
    })();
  }, [selectedUser?.id]);

  const sendHistoryReply = async (msgId: string) => {
    if (!historyReplyText.trim() || !session?.user) return;
    const { data } = await supabase.from('message_replies').insert({
      message_id: msgId,
      from_user_id: session.user.id,
      from_name: adminUser?.name ?? 'Improveasy Admin',
      body: historyReplyText.trim(),
    }).select('*, profiles(role)').single();
    if (data) setMsgHistoryReplies(prev => [...prev, data as DbReply]);
    setHistoryReplyText('');
    setHistoryReplyingTo(null);
  };

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(query.toLowerCase()) ||
    u.business.toLowerCase().includes(query.toLowerCase()) ||
    u.email.toLowerCase().includes(query.toLowerCase())
  );

  const createAdminAccount = async () => {
    if (!newAdminName.trim() || !newAdminEmail.trim() || !newAdminPassword.trim()) {
      Alert.alert('Validation', 'Name, email and password are required.');
      return;
    }
    if (newAdminPassword.length < 6) {
      Alert.alert('Validation', 'Password must be at least 6 characters.');
      return;
    }
    setCreatingAdmin(true);
    const { error } = await supabase.functions.invoke('create-admin', {
      body: {
        name: newAdminName.trim(),
        email: newAdminEmail.trim(),
        password: newAdminPassword,
        phone: newAdminPhone.trim(),
        business: newAdminBusiness.trim(),
      },
    });
    setCreatingAdmin(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setCreateAdminOpen(false);
    setNewAdminName(''); setNewAdminEmail(''); setNewAdminPassword('');
    setNewAdminPhone(''); setNewAdminBusiness('');
    Alert.alert('Admin Created', `${newAdminName.trim()} has been added as an admin.`);
    fetchUsers();
  };

  const handleSuspend = async () => {
    if (!selectedUser) return;
    const isSuspended = selectedUser.status === 'suspended';
    const action = isSuspended ? 'unsuspend' : 'suspend';
    Alert.alert(
      isSuspended ? 'Unsuspend User' : 'Suspend User',
      `Are you sure you want to ${action} ${selectedUser.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isSuspended ? 'Unsuspend' : 'Suspend',
          style: isSuspended ? 'default' : 'destructive',
          onPress: async () => {
            setSuspending(true);
            const fn = isSuspended ? 'unsuspend_user' : 'suspend_user';
            const { error } = await supabase.rpc(fn, { target_user_id: selectedUser.id });
            setSuspending(false);
            if (error) { Alert.alert('Error', error.message); return; }
            setSelectedUser(u => u ? { ...u, status: isSuspended ? 'approved' : 'suspended' } : u);
            fetchUsers();
          },
        },
      ]
    );
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;
    Alert.alert(
      'Delete User',
      `Permanently delete ${selectedUser.name}? This cannot be undone — all their data will be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            const { error } = await supabase.rpc('delete_user_account', { target_user_id: selectedUser.id });
            setDeleting(false);
            if (error) { Alert.alert('Error', error.message); return; }
            setSelectedUser(null);
            fetchUsers();
          },
        },
      ]
    );
  };

  const sendBroadcast = async () => {
    if (!broadcastSubject.trim() || !broadcastBody.trim()) return;
    setBroadcastSending(true);
    const { error } = await supabase.from('messages').insert({
      user_id: null,
      from_name: 'Improveasy Admin',
      subject: broadcastSubject.trim(),
      body: broadcastBody.trim(),
      read: false,
      allow_replies: broadcastAllowReplies,
    });
    if (error) { setBroadcastSending(false); Alert.alert('Error', error.message); return; }
    const approved = users.filter(u => u.status === 'approved');
    approved.forEach(u => sendEmail({ type: 'message_notification', to: u.email, name: u.name }));
    setBroadcastSending(false);
    setBroadcastOpen(false);
    setBroadcastSubject('');
    setBroadcastBody('');
    setBroadcastAllowReplies(true);
    Alert.alert('Broadcast Sent', `Message sent to ${approved.length} user${approved.length !== 1 ? 's' : ''}.`);
  };

  const sendMessage = async () => {
    if (!selectedUser || !msgSubject.trim() || !msgBody.trim()) return;
    setSending(true);
    const { error } = await supabase.from('messages').insert({
      user_id: selectedUser.id,
      from_name: 'Improveasy Admin',
      subject: msgSubject.trim(),
      body: msgBody.trim(),
      read: false,
      allow_replies: msgAllowReplies,
    });
    setSending(false);
    if (error) { Alert.alert('Error', error.message); return; }
    sendEmail({ type: 'message_notification', to: selectedUser.email, name: selectedUser.name });
    setMsgOpen(false);
    setMsgSubject('');
    setMsgBody('');
    setMsgAllowReplies(true);
    Alert.alert('Message Sent', `Message sent to ${selectedUser.name}.`);
  };

  if (selectedUser) {
    const s = STATUS_STYLES[selectedUser.status] || STATUS_STYLES.pending;
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <TouchableOpacity onPress={() => setSelectedUser(null)} style={styles.backBtn}>
            <Icons.arrowl color={COLORS.LIME} size={16} />
            <Text style={styles.backText}>Back to Users</Text>
          </TouchableOpacity>

          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailAvatar}>
                <Text style={styles.detailAvatarText}>{selectedUser.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailName}>{selectedUser.name}</Text>
                <Text style={styles.detailBiz}>{selectedUser.business}</Text>
              </View>
              <Badge label={s.label} color={s.color} bg={s.bg} />
            </View>
            {([
              ['Email',      selectedUser.email],
              ['Phone',      selectedUser.phone],
              ['Role',       selectedUser.role],
              ['Jobs',       String(selectedUser.job_count ?? 0)],
              ['Commission', `£${(selectedUser.total_commission ?? 0).toLocaleString()}`],
              ['Joined',     formatDate(selectedUser.created_at)],
            ] as [string, string][]).map(([k, v]) => (
              <View key={k} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{k}</Text>
                <Text style={styles.detailValue}>{v}</Text>
              </View>
            ))}
          </Card>

          <Button onPress={() => setMsgOpen(true)} full size="lg">
            <Icons.msg color={COLORS.NAVY} size={16} /> Send Message
          </Button>

          <View style={styles.dangerRow}>
            <Button
              onPress={handleSuspend}
              variant="warn"
              size="sm"
              style={{ flex: 1 }}
              disabled={suspending}
            >
              {suspending ? 'Updating…' : selectedUser.status === 'suspended' ? 'Unsuspend User' : 'Suspend User'}
            </Button>
            <Button
              onPress={handleDeleteUser}
              variant="danger"
              size="sm"
              style={{ flex: 1 }}
              disabled={deleting}
            >
              {deleting ? 'Deleting…' : 'Delete User'}
            </Button>
          </View>

          {msgHistory.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Message History</Text>
              {msgHistory.map(msg => {
                const threadReplies = msgHistoryReplies.filter(r => r.message_id === msg.id);
                return (
                  <Card key={msg.id} style={styles.historyCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Text style={styles.historySubject}>{msg.subject}</Text>
                      <Text style={styles.historyDate}>{formatDate(msg.created_at)}</Text>
                    </View>
                    <Text style={styles.historyBody}>{msg.body}</Text>
                    {threadReplies.length > 0 && (
                      <View style={styles.replyThread}>
                        {threadReplies.map(reply => {
                          const isAdminReply = reply.profiles?.role === 'admin';
                          return (
                            <View key={reply.id} style={[styles.replyBubble, isAdminReply ? styles.replyBubbleAdmin : styles.replyBubbleUser]}>
                              <Text style={styles.replyBubbleSender}>{reply.from_name}</Text>
                              <Text style={styles.replyBubbleBody}>{reply.body}</Text>
                            </View>
                          );
                        })}
                      </View>
                    )}
                    {historyReplyingTo === msg.id ? (
                      <View style={styles.replyBox}>
                        <TextInput
                          value={historyReplyText}
                          onChangeText={setHistoryReplyText}
                          placeholder="Type your reply..."
                          placeholderTextColor={COLORS.GRAY400}
                          style={styles.replyInput}
                          multiline
                        />
                        <View style={styles.replyActions}>
                          <Button size="sm" variant="ghost" onPress={() => setHistoryReplyingTo(null)}>Cancel</Button>
                          <Button size="sm" onPress={() => sendHistoryReply(msg.id)}>
                            <Icons.send color={COLORS.NAVY} size={12} /> Send
                          </Button>
                        </View>
                      </View>
                    ) : (
                      <TouchableOpacity onPress={() => setHistoryReplyingTo(msg.id)} style={styles.replyTrigger}>
                        <Icons.send color={COLORS.LIME} size={13} />
                        <Text style={styles.replyTriggerText}>Reply</Text>
                      </TouchableOpacity>
                    )}
                  </Card>
                );
              })}
            </>
          )}
        </ScrollView>

        <Modal visible={msgOpen} animationType="slide" presentationStyle="pageSheet">
          <SafeAreaView style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Send Message</Text>
              <TouchableOpacity onPress={() => setMsgOpen(false)}>
                <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
              </TouchableOpacity>
            </View>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
              <Text style={styles.msgTo}>To: <Text style={{ fontWeight: '700', color: COLORS.WHITE }}>{selectedUser.name}</Text></Text>
              <TextInput
                value={msgSubject}
                onChangeText={setMsgSubject}
                placeholder="Subject"
                placeholderTextColor={COLORS.GRAY400}
                style={styles.msgInput}
              />
              <TextInput
                value={msgBody}
                onChangeText={setMsgBody}
                placeholder="Write your message…"
                placeholderTextColor={COLORS.GRAY400}
                multiline
                style={[styles.msgInput, styles.msgBodyInput]}
                textAlignVertical="top"
              />
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.toggleLabel}>Allow replies</Text>
                  <Text style={styles.toggleHint}>Let the user reply to this message</Text>
                </View>
                <Switch
                  value={msgAllowReplies}
                  onValueChange={setMsgAllowReplies}
                  trackColor={{ false: 'rgba(255,255,255,0.2)', true: COLORS.LIME }}
                  thumbColor={COLORS.WHITE}
                />
              </View>
              <Button onPress={sendMessage} full size="lg" disabled={sending || !msgSubject.trim() || !msgBody.trim()}>
                {sending ? 'Sending…' : 'Send Message'}
              </Button>
            </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.statsRow}>
          <Stat icon={<Icons.users color={COLORS.NAVY} />} label="Total" value={users.length} accent={COLORS.NAVY} style={{ flex: 1 }} />
          <Stat icon={<Icons.chkcirc color={COLORS.LIME} />} label="Approved" value={users.filter(u => u.status === 'approved').length} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>
        <View style={styles.statsRow}>
          <Stat icon={<Icons.clock color="#f59e0b" />} label="Pending" value={users.filter(u => u.status === 'pending').length} accent="#f59e0b" style={{ flex: 1 }} />
          <Stat icon={<Icons.xcirc color="#dc2626" />} label="Declined" value={users.filter(u => u.status === 'declined').length} accent="#dc2626" style={{ flex: 1 }} />
        </View>

        <TouchableOpacity onPress={() => setCreateAdminOpen(true)} style={styles.createAdminBtn} activeOpacity={0.8}>
          <Icons.users color={COLORS.LIME} size={16} />
          <Text style={styles.createAdminBtnText}>Create New Admin Account</Text>
          <Icons.chevr color={`${COLORS.WHITE}88`} size={12} />
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setBroadcastOpen(true)} style={styles.broadcastBtn} activeOpacity={0.8}>
          <Icons.bell color={COLORS.LIME} size={16} />
          <Text style={styles.broadcastBtnText}>Broadcast Message to All Users</Text>
          <Icons.chevr color={`${COLORS.WHITE}88`} size={12} />
        </TouchableOpacity>

        <View style={styles.searchRow}>
          <Icons.search color={`${COLORS.WHITE}44`} size={16} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name, business or email…"
            placeholderTextColor={COLORS.GRAY400}
            style={styles.searchInput}
          />
        </View>

        {loading && <Text style={styles.emptyText}>Loading users…</Text>}
        {!loading && filtered.length === 0 && <Text style={styles.emptyText}>No users found.</Text>}

        {filtered.map(u => {
          const s = STATUS_STYLES[u.status] || STATUS_STYLES.pending;
          return (
            <TouchableOpacity key={u.id} onPress={() => setSelectedUser(u)} activeOpacity={0.75}>
            <Card style={styles.userCard}>
              <View style={styles.userRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{u.name[0]}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName}>{u.name}</Text>
                  <Text style={styles.userBiz}>{u.business}</Text>
                  <Text style={styles.userEmail}>{u.email}</Text>
                </View>
                <Badge label={s.label} color={s.color} bg={s.bg} />
              </View>
              <View style={styles.metaRow}>
                {[
                  { label: 'ROLE',       value: u.role },
                  { label: 'JOBS',       value: String(u.job_count ?? 0) },
                  { label: 'COMMISSION', value: `£${(u.total_commission ?? 0).toLocaleString()}`, green: true },
                  { label: 'JOINED',     value: formatDate(u.created_at) },
                ].map(item => (
                  <View key={item.label} style={styles.metaItem}>
                    <Text style={styles.metaLabel}>{item.label}</Text>
                    <Text style={[styles.metaValue, item.green && { color: COLORS.LIME }]}>{item.value}</Text>
                  </View>
                ))}
              </View>
            </Card>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={createAdminOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create Admin Account</Text>
            <TouchableOpacity onPress={() => setCreateAdminOpen(false)}>
              <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
            <View style={styles.createAdminBanner}>
              <Icons.users color="#7ab8f5" size={15} />
              <Text style={styles.createAdminBannerText}>
                Admin accounts have full access to all users, jobs, commission, and settings.
              </Text>
            </View>
            <TextInput
              value={newAdminName}
              onChangeText={setNewAdminName}
              placeholder="Full Name *"
              placeholderTextColor={COLORS.GRAY400}
              style={styles.msgInput}
            />
            <TextInput
              value={newAdminEmail}
              onChangeText={setNewAdminEmail}
              placeholder="Email Address *"
              placeholderTextColor={COLORS.GRAY400}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.msgInput}
            />
            <View style={{ position: 'relative' }}>
              <TextInput
                value={newAdminPassword}
                onChangeText={setNewAdminPassword}
                placeholder="Password * (min 6 characters)"
                placeholderTextColor={COLORS.GRAY400}
                secureTextEntry={!newAdminShowPwd}
                style={[styles.msgInput, { paddingRight: 48 }]}
              />
              <TouchableOpacity
                onPress={() => setNewAdminShowPwd(p => !p)}
                style={{ position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center' }}
                activeOpacity={0.7}
              >
                {newAdminShowPwd
                  ? <Icons.eyeoff color={COLORS.GRAY400} size={18} />
                  : <Icons.eye color={COLORS.GRAY400} size={18} />
                }
              </TouchableOpacity>
            </View>
            <TextInput
              value={newAdminPhone}
              onChangeText={setNewAdminPhone}
              placeholder="Phone Number"
              placeholderTextColor={COLORS.GRAY400}
              keyboardType="phone-pad"
              style={styles.msgInput}
            />
            <TextInput
              value={newAdminBusiness}
              onChangeText={setNewAdminBusiness}
              placeholder="Business / Organisation (optional)"
              placeholderTextColor={COLORS.GRAY400}
              style={styles.msgInput}
            />
            <Button
              onPress={createAdminAccount}
              full
              size="lg"
              disabled={creatingAdmin || !newAdminName.trim() || !newAdminEmail.trim() || !newAdminPassword.trim()}
            >
              {creatingAdmin ? 'Creating…' : 'Create Admin Account'}
            </Button>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <Modal visible={broadcastOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Broadcast Message</Text>
            <TouchableOpacity onPress={() => setBroadcastOpen(false)}>
              <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
            </TouchableOpacity>
          </View>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={styles.broadcastBanner}>
              <Icons.bell color="#f59e0b" size={16} />
              <Text style={styles.broadcastBannerText}>
                Sends to all <Text style={{ fontWeight: '800' }}>{users.filter(u => u.status === 'approved').length} approved</Text> users
              </Text>
            </View>
            <TextInput
              value={broadcastSubject}
              onChangeText={setBroadcastSubject}
              placeholder="Subject"
              placeholderTextColor={COLORS.GRAY400}
              style={styles.msgInput}
            />
            <TextInput
              value={broadcastBody}
              onChangeText={setBroadcastBody}
              placeholder="Write your broadcast message…"
              placeholderTextColor={COLORS.GRAY400}
              multiline
              style={[styles.msgInput, styles.msgBodyInput]}
              textAlignVertical="top"
            />
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleLabel}>Allow replies</Text>
                <Text style={styles.toggleHint}>Let users reply to this broadcast</Text>
              </View>
              <Switch
                value={broadcastAllowReplies}
                onValueChange={setBroadcastAllowReplies}
                trackColor={{ false: 'rgba(255,255,255,0.2)', true: COLORS.LIME }}
                thumbColor={COLORS.WHITE}
              />
            </View>
            <Button onPress={sendBroadcast} full size="lg" disabled={broadcastSending || !broadcastSubject.trim() || !broadcastBody.trim()}>
              {broadcastSending ? 'Sending…' : 'Send to All Users'}
            </Button>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  statsRow: { flexDirection: 'row', gap: 12 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', paddingHorizontal: 12, paddingVertical: 10 },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.WHITE },
  userCard: { padding: 16 },
  userRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 16 },
  userName: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  userBiz: { fontSize: 12, color: '#8ba3bc', marginTop: 1 },
  userEmail: { fontSize: 11, color: '#5a7a9a', marginTop: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  metaItem: {},
  metaLabel: { fontSize: 9, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, marginTop: 2 },
  emptyText: { textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13, padding: 20 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  backText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },
  dangerRow: { flexDirection: 'row', gap: 10 },
  detailCard: { padding: 20, gap: 0, marginBottom: 4 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  detailAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  detailAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 20 },
  detailName: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  detailBiz: { fontSize: 13, color: '#8ba3bc', marginTop: 2 },
  detailRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  detailLabel: { fontSize: 10, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  detailValue: { fontSize: 13, color: COLORS.WHITE, fontWeight: '500' },
  modalContainer: { flex: 1, backgroundColor: COLORS.NAVY },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.WHITE },
  msgTo: { fontSize: 13, color: '#8ba3bc' },
  msgInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 10, padding: 12, fontSize: 14, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)' },
  msgBodyInput: { minHeight: 140 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, marginTop: 4 },
  historyCard: { padding: 16, gap: 8 },
  historySubject: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE, flex: 1 },
  historyDate: { fontSize: 11, color: '#5a7a9a', marginLeft: 8 },
  historyBody: { fontSize: 13, color: '#8ba3bc', lineHeight: 19 },
  replyThread: { gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  replyBubble: { borderRadius: 10, padding: 10, gap: 2, maxWidth: '88%' },
  replyBubbleUser: { backgroundColor: 'rgba(255,255,255,0.08)', alignSelf: 'flex-end' },
  replyBubbleAdmin: { backgroundColor: 'rgba(22,163,74,0.15)', alignSelf: 'flex-start', borderLeftWidth: 3, borderLeftColor: COLORS.LIME },
  replyBubbleSender: { fontSize: 10, fontWeight: '700', color: COLORS.LIME, textTransform: 'uppercase', letterSpacing: 0.3 },
  replyBubbleBody: { fontSize: 13, color: COLORS.WHITE, lineHeight: 18 },
  replyBox: { gap: 10, marginTop: 8 },
  replyInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 8, padding: 10, fontSize: 13, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)', minHeight: 70, textAlignVertical: 'top' },
  replyActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  replyTrigger: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, alignSelf: 'flex-start' },
  replyTriggerText: { fontSize: 13, fontWeight: '700', color: COLORS.LIME },
  broadcastBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, borderWidth: 1, borderColor: `${COLORS.LIME}44`, paddingHorizontal: 14, paddingVertical: 12 },
  broadcastBtnText: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  broadcastBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(245,158,11,0.12)', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)', paddingHorizontal: 12, paddingVertical: 10 },
  broadcastBannerText: { fontSize: 13, color: '#f59e0b' },
  createAdminBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, borderWidth: 1, borderColor: `${COLORS.LIME}44`, paddingHorizontal: 14, paddingVertical: 12 },
  createAdminBtnText: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  createAdminBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: 'rgba(59,130,246,0.12)', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(59,130,246,0.3)', paddingHorizontal: 12, paddingVertical: 10 },
  createAdminBannerText: { flex: 1, fontSize: 13, color: '#7ab8f5', lineHeight: 18 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', paddingHorizontal: 14, paddingVertical: 10, gap: 12 },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  toggleHint: { fontSize: 11, color: '#5a7a9a', marginTop: 2 },
});
