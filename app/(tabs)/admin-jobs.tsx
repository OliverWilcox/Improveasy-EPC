import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, RefreshControl, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, STAGES, MEASURES } from '../../src/constants';
import { Card, Badge, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

type Job = {
  id: string;
  user_id: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  address: string;
  measures: any[];
  total_saving: number;
  commission: number;
  status: string;
  created_at: string;
  profiles?: { name: string; business: string };
};

const STAGE_MAP: Record<string, { label: string; color: string; bg: string }> = {};
STAGES.forEach(s => { STAGE_MAP[s.key] = { label: s.label, color: s.color, bg: s.bg }; });

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminJobsScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [pickerJob, setPickerJob] = useState<Job | null>(null);
  const [updating, setUpdating] = useState(false);
  const [measuresJob, setMeasuresJob] = useState<Job | null>(null);
  const [editMeasureIds, setEditMeasureIds] = useState<number[]>([]);
  const [savingMeasures, setSavingMeasures] = useState(false);

  const fetchJobs = async () => {
    const { data } = await supabase
      .from('jobs')
      .select('*, profiles(name, business)')
      .order('created_at', { ascending: false });
    if (data) setJobs(data as Job[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchJobs(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchJobs(); };

  const filtered = filter === 'all' ? jobs : jobs.filter(j => j.status === filter);
  const totalCommission = jobs.reduce((sum, j) => sum + j.commission, 0);

  const updateStatus = async (jobId: string, status: string) => {
    setUpdating(true);
    const job = jobs.find(j => j.id === jobId);
    const { error } = await supabase.from('jobs').update({ status }).eq('id', jobId);
    setUpdating(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setJobs(prev => prev.map(j => j.id === jobId ? { ...j, status } : j));
    setPickerJob(null);
    if (job) {
      const stage = STAGE_MAP[status];
      supabase.from('notifications').insert({
        user_id: job.user_id,
        title: 'Job Status Updated',
        body: `${job.client_name} — ${job.address} is now: ${stage?.label ?? status}`,
        type: 'job_status',
      });
    }
  };

  const openMeasuresEditor = (job: Job) => {
    const currentIds = Array.isArray(job.measures) ? job.measures.map((m: any) => m.id) : [];
    setEditMeasureIds(currentIds);
    setMeasuresJob(job);
  };

  const saveMeasures = async () => {
    if (!measuresJob) return;
    setSavingMeasures(true);
    const selected = MEASURES.filter(m => editMeasureIds.includes(m.id));
    const newMeasures = selected.map(m => ({ id: m.id, name: m.name, saving: m.saving, cashPrice: m.cashPrice }));
    const newTotalSaving = selected.reduce((s, m) => s + m.saving, 0);
    const newCommission = selected.reduce((s, m) => s + (m.commission ?? 0), 0);
    const { error } = await supabase.from('jobs').update({
      measures: newMeasures,
      total_saving: newTotalSaving,
      commission: newCommission,
    }).eq('id', measuresJob.id);
    setSavingMeasures(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setJobs(prev => prev.map(j => j.id === measuresJob.id
      ? { ...j, measures: newMeasures, total_saving: newTotalSaving, commission: newCommission }
      : j));
    setMeasuresJob(null);
  };

  const measureSummary = (measures: any[]) => {
    if (!Array.isArray(measures) || !measures.length) return '—';
    return measures.map((m: any) => m.name || m).join(', ');
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.statsRow}>
          <Stat icon={<Icons.clip color={COLORS.LIME} />} label="Total Jobs" value={jobs.length} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.dollar color={COLORS.LIME} />} label="Commission" value={`£${totalCommission.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
          <TouchableOpacity onPress={() => setFilter('all')} style={[styles.pill, filter === 'all' && styles.pillActive]}>
            <Text style={[styles.pillText, filter === 'all' && styles.pillTextActive]}>All ({jobs.length})</Text>
          </TouchableOpacity>
          {STAGES.map(s => {
            const count = jobs.filter(j => j.status === s.key).length;
            return (
              <TouchableOpacity key={s.key} onPress={() => setFilter(s.key)} style={[styles.pill, filter === s.key && { backgroundColor: s.color, borderColor: s.color }]}>
                <Text style={[styles.pillText, filter === s.key && styles.pillTextActive]}>{s.label} ({count})</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading && <Text style={styles.emptyText}>Loading jobs…</Text>}

        {!loading && filtered.length === 0 && (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No jobs found for this filter.</Text>
          </Card>
        )}

        {filtered.map(job => {
          const stage = STAGE_MAP[job.status] || { label: job.status, color: COLORS.GRAY400, bg: COLORS.GRAY100 };
          const agentName = job.profiles?.name || '—';
          return (
            <Card key={job.id} style={styles.jobCard}>
              <View style={styles.jobHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.jobClient}>{job.client_name}</Text>
                  <View style={styles.jobAddressRow}>
                    <Icons.pin color={`${COLORS.WHITE}44`} size={11} />
                    <Text style={styles.jobAddress}>{job.address}</Text>
                  </View>
                </View>
                <Badge label={stage.label} color={stage.color} bg={stage.bg} />
              </View>

              <View style={styles.jobMeta}>
                {[
                  { label: 'MEASURES', value: measureSummary(job.measures) },
                  { label: 'SAVING', value: `£${job.total_saving.toLocaleString()}/yr` },
                  { label: 'COMMISSION', value: `£${job.commission.toLocaleString()}`, green: true },
                  { label: 'AGENT', value: agentName },
                  { label: 'DATE', value: formatDate(job.created_at) },
                ].map(item => (
                  <View key={item.label} style={styles.metaItem}>
                    <Text style={styles.metaLabel}>{item.label}</Text>
                    <Text style={[styles.metaValue, item.green && { color: COLORS.LIME }]} numberOfLines={1}>{item.value}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.jobActions}>
                <TouchableOpacity
                  style={styles.statusBtn}
                  onPress={() => setPickerJob(job)}
                  activeOpacity={0.7}
                >
                  <Icons.edit color={COLORS.LIME} size={13} />
                  <Text style={styles.statusBtnText}>Update Status</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.statusBtn}
                  onPress={() => openMeasuresEditor(job)}
                  activeOpacity={0.7}
                >
                  <Icons.edit color={COLORS.LIME} size={13} />
                  <Text style={styles.statusBtnText}>Edit Measures</Text>
                </TouchableOpacity>
              </View>
            </Card>
          );
        })}
      </ScrollView>

      {/* Measures editor modal */}
      <Modal visible={!!measuresJob} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={[styles.pickerSheet, { maxHeight: '85%' }]}>
            <Text style={styles.pickerTitle}>Edit Measures</Text>
            {measuresJob && <Text style={styles.pickerSub}>{measuresJob.client_name} · {measuresJob.address}</Text>}
            <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 8 }}>
              {MEASURES.map(m => {
                const selected = editMeasureIds.includes(m.id);
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.measureOption, selected && styles.measureOptionSelected]}
                    onPress={() => setEditMeasureIds(prev => selected ? prev.filter(id => id !== m.id) : [...prev, m.id])}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.measureOptionIcon}>{m.icon}</Text>
                    <Text style={[styles.measureOptionText, selected && { color: COLORS.WHITE, fontWeight: '700' }]} numberOfLines={2}>{m.name}</Text>
                    {selected && <Icons.check color={COLORS.LIME} size={14} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity
              style={[styles.statusBtn, { alignSelf: 'stretch', justifyContent: 'center', paddingVertical: 14 }]}
              onPress={saveMeasures}
              disabled={savingMeasures || editMeasureIds.length === 0}
              activeOpacity={0.7}
            >
              {savingMeasures
                ? <ActivityIndicator color={COLORS.LIME} size="small" />
                : <Text style={styles.statusBtnText}>Save Measures ({editMeasureIds.length})</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={styles.pickerCancel} onPress={() => setMeasuresJob(null)}>
              <Text style={styles.pickerCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Status picker modal */}
      <Modal visible={!!pickerJob} transparent animationType="fade">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setPickerJob(null)}>
          <View style={styles.pickerSheet}>
            <Text style={styles.pickerTitle}>Update Status</Text>
            {pickerJob && <Text style={styles.pickerSub}>{pickerJob.client_name} · {pickerJob.address}</Text>}
            {STAGES.map(s => (
              <TouchableOpacity
                key={s.key}
                style={[styles.pickerOption, pickerJob?.status === s.key && { backgroundColor: s.bg }]}
                onPress={() => !updating && pickerJob && updateStatus(pickerJob.id, s.key)}
              >
                <View style={[styles.pickerDot, { backgroundColor: s.color }]} />
                <Text style={[styles.pickerOptionText, pickerJob?.status === s.key && { color: s.color, fontWeight: '800' }]}>{s.label}</Text>
                {pickerJob?.status === s.key && <Icons.check color={s.color} size={13} />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.pickerCancel} onPress={() => setPickerJob(null)}>
              <Text style={styles.pickerCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  statsRow: { flexDirection: 'row', gap: 12 },
  filterScroll: { marginHorizontal: -2 },
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 2, paddingVertical: 4 },
  pill: { paddingVertical: 6, paddingHorizontal: 13, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)' },
  pillActive: { backgroundColor: `${COLORS.LIME}22`, borderColor: COLORS.LIME },
  pillText: { fontSize: 12, fontWeight: '600', color: `${COLORS.WHITE}66` },
  pillTextActive: { color: COLORS.LIME },
  emptyCard: { padding: 28, alignItems: 'center' },
  emptyText: { fontSize: 14, color: `${COLORS.WHITE}55`, textAlign: 'center' },
  jobCard: { padding: 16, gap: 12 },
  jobHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  jobClient: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  jobAddressRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  jobAddress: { fontSize: 11, color: '#5a7a9a', flex: 1 },
  jobMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  metaItem: { minWidth: '28%' },
  metaLabel: { fontSize: 9, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { fontSize: 12, fontWeight: '700', color: COLORS.WHITE, marginTop: 2 },
  statusBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: `${COLORS.LIME}15`, borderRadius: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  statusBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },
  jobActions: { flexDirection: 'row', gap: 8 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  measureOption: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, marginBottom: 4 },
  measureOptionSelected: { backgroundColor: `${COLORS.LIME}15` },
  measureOptionIcon: { fontSize: 18, minWidth: 26 },
  measureOptionText: { flex: 1, fontSize: 13, color: '#8ba3bc' },
  pickerSheet: { backgroundColor: COLORS.NAVY, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 4, borderTopWidth: 1, borderColor: `${COLORS.LIME}33` },
  pickerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE, marginBottom: 2 },
  pickerSub: { fontSize: 13, color: '#8ba3bc', marginBottom: 12 },
  pickerOption: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderRadius: 10 },
  pickerDot: { width: 10, height: 10, borderRadius: 5 },
  pickerOptionText: { flex: 1, fontSize: 14, color: COLORS.WHITE },
  pickerCancel: { marginTop: 8, padding: 14, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10 },
  pickerCancelText: { fontSize: 14, fontWeight: '700', color: '#8ba3bc' },
});
