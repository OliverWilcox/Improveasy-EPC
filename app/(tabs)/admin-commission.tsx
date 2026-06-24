import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Button, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

type Job = { id: string; client_name: string; commission: number; status: string; measures: any[] };
type CommissionConfig = { defaultRate: string; assessorRate: string; introducerRate: string; minJobValue: string };

const DEFAULT_CONFIG: CommissionConfig = {
  defaultRate: '15',
  assessorRate: '10',
  introducerRate: '5',
  minJobValue: '100',
};

export default function AdminCommissionScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [config, setConfig] = useState<CommissionConfig>(DEFAULT_CONFIG);
  const [saved, setSaved] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const fetchData = async () => {
    const [jobRes, configRes] = await Promise.all([
      supabase.from('jobs').select('id, client_name, commission, status, measures').order('created_at', { ascending: false }),
      supabase.from('commission_settings').select('*').single(),
    ]);
    if (jobRes.data) setJobs(jobRes.data as Job[]);
    if (configRes.data) {
      setConfig({
        defaultRate: String(configRes.data.default_rate),
        assessorRate: String(configRes.data.assessor_rate),
        introducerRate: String(configRes.data.introducer_rate),
        minJobValue: String(configRes.data.min_job_value),
      });
    }
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const releasedCommission = jobs.filter(j => j.status === 'comm_paid').reduce((s, j) => s + j.commission, 0);
  const pendingCommission = jobs.filter(j => j.status === 'completed').reduce((s, j) => s + j.commission, 0);
  const potentialCommission = jobs.filter(j => ['lead_created', 'booking_sent', 'install_booked', 'no_response'].includes(j.status)).reduce((s, j) => s + j.commission, 0);

  const handleSave = async () => {
    setSavingConfig(true);
    const { error } = await supabase.from('commission_settings').upsert({
      id: 1,
      default_rate: parseFloat(config.defaultRate) || 0,
      assessor_rate: parseFloat(config.assessorRate) || 0,
      introducer_rate: parseFloat(config.introducerRate) || 0,
      min_job_value: parseFloat(config.minJobValue) || 0,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });
    setSavingConfig(false);
    if (error) { Alert.alert('Error', error.message); return; }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    Alert.alert('Settings Saved', 'Commission rates have been updated.');
  };

  const measureSummary = (measures: any[]) => {
    if (!Array.isArray(measures) || !measures.length) return '—';
    return measures.map((m: any) => m.name || m).slice(0, 2).join(', ') + (measures.length > 2 ? '…' : '');
  };

  const field = (label: string, key: keyof CommissionConfig, suffix: string, hint: string) => (
    <View style={styles.fieldRow} key={key}>
      <View style={styles.fieldInfo}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <Text style={styles.fieldHint}>{hint}</Text>
      </View>
      <View style={styles.inputWrap}>
        <TextInput
          value={config[key]}
          onChangeText={v => setConfig(prev => ({ ...prev, [key]: v.replace(/[^0-9.]/g, '') }))}
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <Text style={styles.inputSuffix}>{suffix}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.statsRow}>
          <Stat icon={<Icons.chkcirc color={COLORS.LIME} />} label="Released" value={`£${releasedCommission.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.clock color={COLORS.LIME} />} label="Pending Payout" value={`£${pendingCommission.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>
        <View style={styles.statsRow}>
          <Stat icon={<Icons.dollar color={COLORS.LIME} />} label="Potential" value={`£${potentialCommission.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.clip color={COLORS.LIME} />} label="Total Jobs" value={jobs.length} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>

        <Card style={styles.configCard}>
          <Text style={styles.configTitle}>Commission Rates</Text>
          <Text style={styles.configSub}>Configure how commission is split between parties.</Text>
          {field('Default Rate', 'defaultRate', '%', 'Applied when no specific role rate is set')}
          {field('Assessor Rate', 'assessorRate', '%', 'Commission rate for DEA / Assessors')}
          {field('Introducer Rate', 'introducerRate', '%', 'Commission rate for brokers and introducers')}
          {field('Minimum Job Value', 'minJobValue', '£', 'Minimum job value to qualify for commission')}
          {saved && (
            <View style={styles.savedBanner}>
              <Icons.check color={COLORS.LIME} size={14} />
              <Text style={styles.savedText}>Commission rates saved successfully.</Text>
            </View>
          )}
          <Button onPress={handleSave} full variant="navy" disabled={savingConfig}>
            {savingConfig ? 'Saving…' : 'Save Settings'}
          </Button>
        </Card>

        <Card style={styles.breakdownCard}>
          <Text style={styles.configTitle}>Per-Job Breakdown</Text>
          {loading && <Text style={styles.emptyText}>Loading…</Text>}
          {!loading && jobs.length === 0 && <Text style={styles.emptyText}>No jobs yet.</Text>}
          {jobs.map((job, i) => (
            <View key={job.id} style={[styles.jobRow, i > 0 && styles.jobBorder]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.jobClient}>{job.client_name}</Text>
                <Text style={styles.jobMeasure}>{measureSummary(job.measures)}</Text>
              </View>
              <View style={styles.jobRight}>
                <Text style={styles.jobComm}>£{job.commission}</Text>
                <Text style={[styles.jobStatus, job.status === 'comm_paid' && styles.jobStatusPaid, job.status === 'completed' && styles.jobStatusPending]}>
                  {job.status === 'comm_paid' ? 'Released' : job.status === 'completed' ? 'Pending' : 'Potential'}
                </Text>
              </View>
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
  configCard: { padding: 20, gap: 16 },
  configTitle: { fontSize: 16, fontWeight: '800', color: COLORS.WHITE },
  configSub: { fontSize: 13, color: '#8ba3bc', marginTop: -8 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldInfo: { flex: 1 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  fieldHint: { fontSize: 11, color: '#5a7a9a', marginTop: 2 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 8, overflow: 'hidden' },
  input: { paddingVertical: 8, paddingHorizontal: 10, fontSize: 14, fontWeight: '700', color: COLORS.WHITE, minWidth: 60, textAlign: 'right', backgroundColor: 'rgba(255,255,255,0.07)' },
  inputSuffix: { paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(255,255,255,0.12)', fontSize: 13, fontWeight: '700', color: '#8ba3bc' },
  savedBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: `${COLORS.LIME}15`, borderRadius: 9, padding: 12, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  savedText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600', flex: 1 },
  breakdownCard: { padding: 18 },
  jobRow: { paddingVertical: 12, flexDirection: 'row', alignItems: 'center' },
  jobBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  jobClient: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  jobMeasure: { fontSize: 11, color: '#8ba3bc', marginTop: 2 },
  jobRight: { alignItems: 'flex-end', gap: 3 },
  jobComm: { fontSize: 14, fontWeight: '800', color: COLORS.LIME },
  jobStatus: { fontSize: 11, fontWeight: '600', color: '#5a7a9a' },
  jobStatusPaid: { color: COLORS.LIME },
  jobStatusPending: { color: COLORS.LIME },
  emptyText: { textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13, padding: 16 },
});
