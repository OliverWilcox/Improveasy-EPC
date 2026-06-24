import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Modal, Alert, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { COLORS, STAGES, MEASURES } from '../../../src/constants';
import { Badge } from '../../../src/components/UIComponents';
import { Icons } from '../../../src/components/Icons';
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/services/supabase';

const DC = { backgroundColor: 'transparent', borderColor: '#E3FE0033', shadowColor: 'transparent', elevation: 0 } as const;

type Measure = { id: number; name: string; saving: number; cashPrice: number };

type Job = {
  id: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  address: string;
  measures: Measure[];
  total_saving: number;
  commission: number;
  status: string;
  created_at: string;
  admin_notes?: string | null;
  profiles?: { name: string; email: string; business: string };
  stage_timestamps?: Record<string, string> | null;
  current_epc_rating?: string | null;
  potential_epc_rating?: string | null;
};

type Booking = {
  id: string;
  booking_type: string;
  status: string;
  created_at: string;
  booking_date: string | null;
  booking_time: string | null;
  booking_day: string | null;
  time_slots: { date: string; day: string; time: string } | null;
};

const BOOKING_TYPE_LABEL: Record<string, string> = {
  energy: 'Energy Advisor Call',
  grant: 'Grant Check Call',
  survey: 'Property Survey',
};

function epcColor(rating: string): string {
  const map: Record<string, string> = {
    A: '#15803d', B: '#16a34a', C: '#65a30d',
    D: '#ca8a04', E: '#ea580c', F: '#dc2626', G: '#991b1b',
  };
  return map[rating?.toUpperCase()] || '#3a5570';
}

function DRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function JobDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [job, setJob] = useState<Job | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [measuresModalOpen, setMeasuresModalOpen] = useState(false);
  const [editMeasureIds, setEditMeasureIds] = useState<number[]>([]);
  const [savingMeasures, setSavingMeasures] = useState(false);
  const [adminNote, setAdminNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from('jobs').select(isAdmin ? '*, profiles(name, email, business)' : '*').eq('id', id).single(),
      supabase.from('bookings').select('*, time_slots(date, day, time)').eq('job_id', id).order('created_at', { ascending: false }),
    ]).then(([jobRes, bookingsRes]) => {
      if (jobRes.data) {
        setJob(jobRes.data as Job);
        setAdminNote((jobRes.data as Job).admin_notes ?? '');
      }
      if (bookingsRes.data) setBookings(bookingsRes.data as Booking[]);
      setLoading(false);
    });
  }, [id, isAdmin]);

  const updateStatus = async (status: string) => {
    if (!job) return;
    setUpdatingStatus(true);
    const { error } = await supabase.from('jobs').update({ status }).eq('id', job.id);
    setUpdatingStatus(false);
    if (error) { Alert.alert('Error', error.message); return; }
    const stage = STAGES.find(s => s.key === status);
    supabase.from('notifications').insert({
      user_id: job.profiles ? undefined : undefined,
      title: 'Job Status Updated',
      body: `${job.client_name} — ${job.address} is now: ${stage?.label ?? status}`,
      type: 'job_status',
    });
    setJob(prev => prev ? { ...prev, status } : prev);
    setStatusModalOpen(false);
  };

  const openMeasuresEditor = () => {
    const currentIds = Array.isArray(job?.measures) ? job!.measures.map(m => m.id) : [];
    setEditMeasureIds(currentIds);
    setMeasuresModalOpen(true);
  };

  const saveNote = async () => {
    if (!job) return;
    setSavingNote(true);
    const { error } = await supabase.from('jobs').update({ admin_notes: adminNote.trim() || null }).eq('id', job.id);
    setSavingNote(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setJob(prev => prev ? { ...prev, admin_notes: adminNote.trim() || null } : prev);
  };

  const saveMeasures = async () => {
    if (!job) return;
    setSavingMeasures(true);
    const selected = MEASURES.filter(m => editMeasureIds.includes(m.id));
    const newMeasures = selected.map(m => ({ id: m.id, name: m.name, saving: m.saving, cashPrice: m.cashPrice }));
    const newTotalSaving = selected.reduce((s, m) => s + m.saving, 0);
    const newCommission = selected.reduce((s, m) => s + (m.commission ?? 0), 0);
    const { error } = await supabase.from('jobs').update({
      measures: newMeasures,
      total_saving: newTotalSaving,
      commission: newCommission,
    }).eq('id', job.id);
    setSavingMeasures(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setJob(prev => prev ? { ...prev, measures: newMeasures, total_saving: newTotalSaving, commission: newCommission } : prev);
    setMeasuresModalOpen(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={COLORS.LIME} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  if (!job) {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <View style={styles.loadingWrap}>
          <Text style={styles.emptyText}>Job not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const stage = STAGES.find(s => s.key === job.status);
  const measures: Measure[] = Array.isArray(job.measures) ? job.measures : [];

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header banner */}
        <View style={styles.banner}>
          <View style={styles.bannerAvatar}>
            <Text style={styles.bannerAvatarText}>{job.client_name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerName}>{job.client_name}</Text>
            <Text style={styles.bannerAddress} numberOfLines={2}>{job.address}</Text>
          </View>
          {stage && <Badge label={stage.label} color={stage.color} bg={stage.bg} />}
        </View>

        {/* Commission + EPC ratings */}
        <View style={styles.statsRow}>
          <View style={[styles.statBox, DC]}>
            <Icons.dollar color={COLORS.LIME} size={18} />
            <Text style={styles.statLabel}>Commission</Text>
            <Text style={styles.statValue}>£{job.commission.toLocaleString()}</Text>
          </View>
          {job.current_epc_rating && (
            <View style={[styles.statBox, DC]}>
              <Text style={styles.epcLabel}>EPC Rating</Text>
              <View style={styles.epcRatingRow}>
                <View style={[styles.epcBadge, { backgroundColor: epcColor(job.current_epc_rating) }]}>
                  <Text style={styles.epcBadgeText}>{job.current_epc_rating}</Text>
                </View>
                <Text style={styles.epcArrow}>→</Text>
                <View style={[styles.epcBadge, { backgroundColor: epcColor(job.potential_epc_rating || '') }]}>
                  <Text style={styles.epcBadgeText}>{job.potential_epc_rating || '?'}</Text>
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Client details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Client Details</Text>
          <View style={[styles.card, DC]}>
            <DRow label="Name" value={job.client_name} />
            <View style={styles.divider} />
            {/* Tap-to-call phone */}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Phone</Text>
              {job.client_phone ? (
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${job.client_phone}`)} activeOpacity={0.7}>
                  <Text style={[styles.rowValue, styles.phoneLink]}>{job.client_phone}</Text>
                </TouchableOpacity>
              ) : (
                <Text style={styles.rowValue}>—</Text>
              )}
            </View>
            <View style={styles.divider} />
            <DRow label="Address" value={job.address} />
            <View style={styles.divider} />
            <DRow label="Registered" value={formatDate(job.created_at)} />
            {isAdmin && job.profiles && (
              <>
                <View style={styles.divider} />
                <View style={styles.agentRow}>
                  <Text style={styles.rowLabel}>Registered By</Text>
                  <View style={styles.agentInfo}>
                    <Text style={styles.agentName}>{job.profiles.name}</Text>
                    <Text style={styles.agentSub}>{job.profiles.business} · {job.profiles.email}</Text>
                  </View>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Admin notes — editable for admins, read-only for users */}
        {isAdmin ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin Note</Text>
            <View style={[styles.card, styles.adminNotesCard]}>
              <TextInput
                value={adminNote}
                onChangeText={setAdminNote}
                placeholder="Add a note visible to the assessor…"
                placeholderTextColor="#5a7a9a"
                style={styles.noteInput}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              <TouchableOpacity
                style={styles.noteSaveBtn}
                onPress={saveNote}
                disabled={savingNote}
                activeOpacity={0.7}
              >
                {savingNote
                  ? <ActivityIndicator color={COLORS.LIME} size="small" />
                  : <Text style={styles.noteSaveBtnText}>Save Note</Text>}
              </TouchableOpacity>
            </View>
          </View>
        ) : job.admin_notes ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes from Improveasy</Text>
            <View style={[styles.card, styles.adminNotesCard]}>
              <View style={styles.adminNotesHeader}>
                <Icons.info color="#f59e0b" size={14} />
                <Text style={styles.adminNotesTitle}>Admin Note</Text>
              </View>
              <Text style={styles.adminNotesBody}>{job.admin_notes}</Text>
            </View>
          </View>
        ) : null}

        {/* Measures */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recommended Measures ({measures.length})</Text>
          <View style={[styles.card, DC]}>
            {measures.length === 0 && (
              <Text style={styles.emptyText}>No measures recorded.</Text>
            )}
            {measures.map((m, i) => (
              <View key={m.id ?? i}>
                {i > 0 && <View style={styles.divider} />}
                <View style={styles.measureRow}>
                  <View style={styles.measureDot} />
                  <Text style={styles.measureName}>{m.name}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Bookings */}
        {bookings.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bookings ({bookings.length})</Text>
            <View style={[styles.card, DC]}>
              {bookings.map((b, i) => (
                <View key={b.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.bookingRow}>
                    <View style={styles.bookingDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bookingType}>{BOOKING_TYPE_LABEL[b.booking_type] ?? b.booking_type}</Text>
                      {(b.booking_day || b.time_slots?.day) ? (
                        <Text style={styles.bookingMeta}>{b.booking_day ?? b.time_slots?.day} · {b.booking_time ?? b.time_slots?.time}</Text>
                      ) : (
                        <Text style={styles.bookingMeta}>Slot not assigned</Text>
                      )}
                    </View>
                    <View style={[styles.bookingStatus, b.status === 'confirmed' && styles.bookingStatusConfirmed]}>
                      <Text style={[styles.bookingStatusText, b.status === 'confirmed' && { color: '#4ade80' }]}>
                        {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Admin actions */}
        {isAdmin && (
          <View style={styles.adminActions}>
            <TouchableOpacity style={styles.adminBtn} onPress={() => setStatusModalOpen(true)} activeOpacity={0.7}>
              <Icons.edit color={COLORS.LIME} size={13} />
              <Text style={styles.adminBtnText}>Update Status</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.adminBtn} onPress={openMeasuresEditor} activeOpacity={0.7}>
              <Icons.edit color={COLORS.LIME} size={13} />
              <Text style={styles.adminBtnText}>Edit Measures</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Status */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Job Status</Text>
          {!isAdmin && <Text style={styles.statusNote}>Status is updated by Improveasy as your job progresses.</Text>}
          <View style={[styles.card, DC]}>
            {STAGES.map((s, i) => {
              const isActive = s.key === job.status;
              const isDone = STAGES.findIndex(x => x.key === job.status) > i;
              return (
                <View key={s.key}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={[styles.stageRow, { alignItems: 'flex-start' }]}>
                    <View style={[styles.stageDot, isDone && styles.stageDotDone, isActive && { backgroundColor: s.color }]}>
                      {isDone && <Icons.check color={COLORS.WHITE} size={10} />}
                      {isActive && <View style={styles.stageDotInner} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.stageLabel, isActive && { color: s.color, fontWeight: '800' }]}>{s.label}</Text>
                      {job.stage_timestamps?.[s.key] && (() => {
                        const d = new Date(job.stage_timestamps![s.key]);
                        if (isNaN(d.getTime())) return null;
                        return (
                          <Text style={styles.stageTimestamp}>
                            {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} at {d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        );
                      })()}
                    </View>
                    {isActive && <Badge label="Current" color={s.color} bg={s.bg} />}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

      </ScrollView>

      {/* Status picker modal */}
      <Modal visible={statusModalOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setStatusModalOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Update Status</Text>
            {job && <Text style={styles.sheetSub}>{job.client_name} · {job.address}</Text>}
            {STAGES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[styles.sheetOption, job?.status === s.key && { backgroundColor: s.bg }]}
                onPress={() => !updatingStatus && updateStatus(s.key)}
                activeOpacity={0.7}
              >
                <View style={[styles.sheetDot, { backgroundColor: s.color }]} />
                <Text style={[styles.sheetOptionText, job?.status === s.key && { color: s.color, fontWeight: '800' }]}>{s.label}</Text>
                {job?.status === s.key && <Icons.check color={s.color} size={13} />}
                {updatingStatus && job?.status === s.key && <ActivityIndicator color={s.color} size="small" />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.sheetCancel} onPress={() => setStatusModalOpen(false)}>
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Measures editor modal */}
      <Modal visible={measuresModalOpen} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={[styles.sheet, { maxHeight: '85%' }]}>
            <Text style={styles.sheetTitle}>Edit Measures</Text>
            {job && <Text style={styles.sheetSub}>{job.client_name} · {job.address}</Text>}
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 8 }}>
              {MEASURES.map(m => {
                const selected = editMeasureIds.includes(m.id);
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.sheetOption, selected && { backgroundColor: `${COLORS.LIME}15` }]}
                    onPress={() => setEditMeasureIds(prev => selected ? prev.filter(id => id !== m.id) : [...prev, m.id])}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontSize: 18, minWidth: 26 }}>{m.icon}</Text>
                    <Text style={[styles.sheetOptionText, selected && { color: COLORS.WHITE, fontWeight: '700' }]} numberOfLines={2}>{m.name}</Text>
                    {selected && <Icons.check color={COLORS.LIME} size={14} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.adminBtn, { justifyContent: 'center', paddingVertical: 14 }]}
              onPress={saveMeasures}
              disabled={savingMeasures || editMeasureIds.length === 0}
              activeOpacity={0.7}
            >
              {savingMeasures
                ? <ActivityIndicator color={COLORS.LIME} size="small" />
                : <Text style={styles.adminBtnText}>Save Measures ({editMeasureIds.length})</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetCancel} onPress={() => setMeasuresModalOpen(false)}>
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scroll: { padding: 16, gap: 16, paddingBottom: 40 },
  loadingWrap: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { color: `${COLORS.WHITE}55`, fontSize: 13, textAlign: 'center', padding: 16 },

  banner: { backgroundColor: 'transparent', borderRadius: 14, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  bannerAvatar: { width: 52, height: 52, borderRadius: 13, backgroundColor: `${COLORS.LIME}20`, justifyContent: 'center', alignItems: 'center' },
  bannerAvatarText: { color: COLORS.LIME, fontWeight: '900', fontSize: 22 },
  bannerName: { color: COLORS.WHITE, fontSize: 18, fontWeight: '800' },
  bannerAddress: { color: `${COLORS.WHITE}66`, fontSize: 12, marginTop: 3, lineHeight: 16 },

  commissionBox: { borderRadius: 12, padding: 16, borderWidth: 1 },
  commissionInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  commissionLabel: { fontSize: 11, color: `${COLORS.WHITE}66`, fontWeight: '600' },
  commissionValue: { fontSize: 22, fontWeight: '900', color: COLORS.LIME },

  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 4 },
  statLabel: { fontSize: 11, color: '#8ba3bc', fontWeight: '600' },
  statValue: { fontSize: 20, fontWeight: '900', color: COLORS.LIME },
  epcLabel: { fontSize: 11, color: '#8ba3bc', fontWeight: '600' },
  epcRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  epcBadge: { width: 28, height: 28, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  epcBadgeText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  epcArrow: { color: '#8ba3bc', fontSize: 14 },

  stageTimestamp: { fontSize: 11, color: '#5a7a9a', marginTop: 2 },

  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  card: { padding: 18, borderRadius: 14, borderWidth: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6 },
  rowLabel: { fontSize: 12, color: `${COLORS.WHITE}55`, fontWeight: '600', width: 90 },
  rowValue: { fontSize: 13, color: COLORS.WHITE, fontWeight: '600', flex: 1, textAlign: 'right' },
  phoneLink: { color: '#7ab8f5', textDecorationLine: 'underline' },
  divider: { height: 1, backgroundColor: `${COLORS.WHITE}10`, marginVertical: 2 },

  adminNotesCard: { backgroundColor: '#2d1e08', borderColor: '#5a3a0a', gap: 12 },
  noteInput: { color: '#fbbf24', fontSize: 13, lineHeight: 20, minHeight: 80, padding: 0 },
  noteSaveBtn: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 16, backgroundColor: `${COLORS.LIME}20`, borderRadius: 8, borderWidth: 1, borderColor: `${COLORS.LIME}44` },
  noteSaveBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },
  adminNotesHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  adminNotesTitle: { fontSize: 12, fontWeight: '800', color: '#f59e0b', textTransform: 'uppercase', letterSpacing: 0.4 },
  adminNotesBody: { fontSize: 13, color: '#fbbf24', lineHeight: 20 },

  measureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  measureDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.LIME },
  measureName: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, flex: 1 },

  statusNote: { fontSize: 12, color: `${COLORS.WHITE}55`, lineHeight: 17, marginBottom: 4 },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  stageDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: `${COLORS.WHITE}15`, justifyContent: 'center', alignItems: 'center' },
  stageDotDone: { backgroundColor: COLORS.LIME },
  stageDotInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.WHITE },
  stageLabel: { fontSize: 13, color: `${COLORS.WHITE}66`, fontWeight: '500', flex: 1 },

  agentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6 },
  agentInfo: { flex: 1, alignItems: 'flex-end' },
  agentName: { fontSize: 13, color: COLORS.LIME, fontWeight: '700' },
  agentSub: { fontSize: 11, color: `${COLORS.WHITE}55`, marginTop: 2, textAlign: 'right' },

  adminActions: { flexDirection: 'row', gap: 10 },
  adminBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  adminBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.NAVY, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 4, borderTopWidth: 1, borderColor: `${COLORS.LIME}33` },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE, marginBottom: 2 },
  sheetSub: { fontSize: 13, color: '#8ba3bc', marginBottom: 12 },
  sheetOption: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 10 },
  sheetDot: { width: 10, height: 10, borderRadius: 5 },
  sheetOptionText: { flex: 1, fontSize: 14, color: COLORS.WHITE },
  sheetCancel: { marginTop: 8, padding: 14, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10 },
  sheetCancelText: { fontSize: 14, fontWeight: '700', color: '#8ba3bc' },
  bookingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  bookingDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#0891b2', flexShrink: 0 },
  bookingType: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  bookingMeta: { fontSize: 11, color: `${COLORS.WHITE}55`, marginTop: 2 },
  bookingStatus: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: `${COLORS.WHITE}10` },
  bookingStatusConfirmed: { backgroundColor: '#0a2a10' },
  bookingStatusText: { fontSize: 11, fontWeight: '700', color: `${COLORS.WHITE}66` },
});
