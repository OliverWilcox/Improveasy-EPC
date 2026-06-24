import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Badge, Button, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';
import { sendEmail } from '../../src/services/email';

type Profile = {
  id: string;
  name: string;
  first_name?: string;
  email: string;
  phone: string;
  business: string;
  role: string;
  status: string;
  created_at: string;
  notes?: string;
  referrer_code?: string;
};

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  pending:  { label: 'Pending',  color: '#d97706', bg: '#fffbeb' },
  approved: { label: 'Approved', color: COLORS.LIME, bg: `${COLORS.LIME}20` },
  declined: { label: 'Declined', color: '#dc2626', bg: '#fef2f2' },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminApprovalsScreen() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchProfiles = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .neq('role', 'admin')
      .order('created_at', { ascending: false });
    if (data) setProfiles(data as Profile[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchProfiles(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchProfiles(); };

  const pending  = profiles.filter(p => p.status === 'pending');
  const reviewed = profiles.filter(p => p.status !== 'pending');

  const openDetail = (profile: Profile) => {
    setSelected(profile);
    setNote(profile.notes || '');
  };

  const action = async (status: string) => {
    if (!selected) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', selected.id);
    setSaving(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setProfiles(prev => prev.map(p => p.id === selected.id ? { ...p, status } : p));
    setSelected(prev => prev ? { ...prev, status } : null);

    if (status === 'approved') {
      sendEmail({ type: 'approval', to: selected.email, name: selected.name, firstName: selected.first_name || selected.name.split(' ')[0], referrerCode: selected.referrer_code });
      Alert.alert('Approved', `${selected.name} has been approved.\n\nThey can now log in to the app.`);
    } else if (status === 'declined') {
      const declining = selected;
      Alert.alert('Confirm Decline', `Decline ${selected.name}'s application?`, [
        { text: 'Cancel', style: 'cancel', onPress: () => {
          setProfiles(prev => prev.map(p => p.id === declining.id ? { ...p, status: declining.status } : p));
          setSelected(prev => prev ? { ...prev, status: declining.status } : null);
        }},
        { text: 'Decline', style: 'destructive', onPress: () => {
          sendEmail({ type: 'decline', to: declining.email, name: declining.name });
        }},
      ]);
    }
  };

  // ── Detail view ────────────────────────────────────────────
  if (selected) {
    const s = STATUS_MAP[selected.status] || STATUS_MAP.pending;
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <TouchableOpacity onPress={() => setSelected(null)} style={styles.backBtn}>
            <Icons.arrowl color={COLORS.LIME} size={16} />
            <Text style={styles.backText}>Back to Approvals</Text>
          </TouchableOpacity>

          <Card style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailAvatar}>
                <Text style={styles.detailAvatarText}>{selected.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.detailName}>{selected.name}</Text>
                <Text style={styles.detailBiz}>{selected.business}</Text>
              </View>
              <Badge label={s.label} color={s.color} bg={s.bg} />
            </View>
            {([
              ['Email',    selected.email],
              ['Phone',    selected.phone],
              ['Role',     selected.role],
              ['Business', selected.business],
              ['Applied',  formatDate(selected.created_at)],
            ] as [string, string][]).map(([k, v]) => (
              <View key={k} style={styles.detailRow}>
                <Text style={styles.detailLabel}>{k}</Text>
                <Text style={styles.detailValue}>{v}</Text>
              </View>
            ))}
          </Card>

          <Card style={styles.notesCard}>
            <Text style={styles.notesTitle}>Internal Notes</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add notes about this application…"
              placeholderTextColor={`${COLORS.WHITE}44`}
              multiline
              style={styles.notesInput}
            />
          </Card>

          {selected.status === 'pending' ? (
            <View style={styles.actionRow}>
              <Button variant="success" onPress={() => action('approved')} style={{ flex: 1 }} disabled={saving}>
                <Icons.chkcirc color={COLORS.LIME} size={14} /> Approve
              </Button>
              <Button variant="danger" onPress={() => action('declined')} style={{ flex: 1 }} disabled={saving}>
                <Icons.xcirc color="#dc2626" size={14} /> Decline
              </Button>
            </View>
          ) : (
            <View style={styles.reviewedNote}>
              <Icons.info color={`${COLORS.WHITE}55`} size={14} />
              <Text style={styles.reviewedNoteText}>
                Application is <Text style={{ color: s.color, fontWeight: '700' }}>{s.label}</Text>.
              </Text>
              <Button size="sm" variant="ghost" onPress={() => action('pending')} disabled={saving}>Reset to Pending</Button>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── List view ──────────────────────────────────────────────
  const AppRow = ({ profile }: { profile: Profile }) => {
    const s = STATUS_MAP[profile.status] || STATUS_MAP.pending;
    return (
      <TouchableOpacity onPress={() => openDetail(profile)} activeOpacity={0.75}>
        <View style={styles.appRow}>
          <View style={styles.appAvatar}>
            <Text style={styles.appAvatarText}>{profile.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.appName}>{profile.name}</Text>
            <Text style={styles.appBiz}>{profile.business} · {profile.role}</Text>
            <Text style={styles.appEmail}>{profile.email}</Text>
          </View>
          <View style={styles.appRight}>
            <Badge label={s.label} color={s.color} bg={s.bg} />
            <Text style={styles.appDate}>{formatDate(profile.created_at)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.statsRow}>
          <Stat icon={<Icons.clock color={COLORS.LIME} />} label="Pending"  value={profiles.filter(p => p.status === 'pending').length}  accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.chkcirc color={COLORS.LIME} />} label="Approved" value={profiles.filter(p => p.status === 'approved').length} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>
        <View style={styles.statsRow}>
          <Stat icon={<Icons.xcirc color={COLORS.LIME} />} label="Declined" value={profiles.filter(p => p.status === 'declined').length} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.users color={COLORS.LIME} />} label="Total" value={profiles.length} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>

        {loading && <Text style={styles.emptyText}>Loading…</Text>}

        {pending.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Pending Review ({pending.length})</Text>
            <Card style={styles.listCard}>
              {pending.map((p, i) => (
                <View key={p.id} style={i > 0 ? styles.rowBorder : undefined}>
                  <AppRow profile={p} />
                </View>
              ))}
            </Card>
          </>
        )}

        <Text style={styles.sectionTitle}>Reviewed ({reviewed.length})</Text>
        <Card style={styles.listCard}>
          {reviewed.length === 0 && <Text style={styles.emptyText}>No reviewed applications yet.</Text>}
          {reviewed.map((p, i) => (
            <View key={p.id} style={i > 0 ? styles.rowBorder : undefined}>
              <AppRow profile={p} />
            </View>
          ))}
        </Card>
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
  appRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  appAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  appAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 15 },
  appName: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  appBiz: { fontSize: 12, color: '#8ba3bc', marginTop: 1 },
  appEmail: { fontSize: 11, color: '#5a7a9a', marginTop: 1 },
  appRight: { alignItems: 'flex-end', gap: 4 },
  appDate: { fontSize: 10, color: '#5a7a9a' },
  emptyText: { padding: 20, textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  backText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },
  detailCard: { padding: 20, gap: 0 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  detailAvatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  detailAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 20 },
  detailName: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  detailBiz: { fontSize: 13, color: '#8ba3bc', marginTop: 2 },
  detailRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  detailLabel: { fontSize: 10, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  detailValue: { fontSize: 13, color: COLORS.WHITE, fontWeight: '500' },
  notesCard: { padding: 18 },
  notesTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE, marginBottom: 10 },
  notesInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 8, padding: 10, fontSize: 13, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)', minHeight: 80, textAlignVertical: 'top' },
  actionRow: { flexDirection: 'row', gap: 8 },
  reviewedNote: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 9, padding: 14, flexWrap: 'wrap' },
  reviewedNoteText: { fontSize: 13, color: '#8ba3bc', flex: 1 },
});
