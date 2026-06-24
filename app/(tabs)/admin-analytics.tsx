import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, STAGES } from '../../src/constants';
import { Card, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

function BarChart({ data, color = COLORS.NAVY }: { data: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <View style={barStyles.container}>
      {data.map(item => (
        <View key={item.label} style={barStyles.barGroup}>
          <View style={barStyles.barTrack}>
            <View style={[barStyles.bar, { width: `${Math.round((item.value / max) * 100)}%`, backgroundColor: color }]} />
          </View>
          <View style={barStyles.labelRow}>
            <Text style={barStyles.barLabel} numberOfLines={1}>{item.label}</Text>
            <Text style={[barStyles.barValue, { color }]}>{item.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const barStyles = StyleSheet.create({
  container: { gap: 10 },
  barGroup: { gap: 5 },
  barTrack: { height: 22, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 6, overflow: 'hidden', justifyContent: 'center' },
  bar: { height: '100%', borderRadius: 6, minWidth: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barLabel: { fontSize: 12, color: '#8ba3bc', flex: 1 },
  barValue: { fontSize: 12, fontWeight: '800' },
});

function PillStat({ label, value, color, total }: { label: string; value: number; color: string; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <View style={pillStyles.wrap}>
      <View style={[pillStyles.dot, { backgroundColor: color }]} />
      <View style={{ flex: 1 }}>
        <Text style={pillStyles.label}>{label}</Text>
        <Text style={pillStyles.pct}>{pct}%</Text>
      </View>
      <Text style={[pillStyles.value, { color }]}>{value}</Text>
    </View>
  );
}

const pillStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.WHITE },
  pct: { fontSize: 11, color: '#5a7a9a' },
  value: { fontSize: 16, fontWeight: '800' },
});

type Job = { id: string; user_id: string; commission: number; status: string; measures: any[]; created_at: string; profiles?: { name: string } };

export default function AdminAnalyticsScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    const { data } = await supabase
      .from('jobs')
      .select('id, user_id, commission, status, measures, created_at, profiles(name)')
      .order('created_at', { ascending: true });
    if (data) setJobs(data as Job[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const totalJobs = jobs.length;
  const totalCommission = jobs.reduce((s, j) => s + j.commission, 0);
  const avgCommission = totalJobs > 0 ? Math.round(totalCommission / totalJobs) : 0;
  const paidJobs = jobs.filter(j => j.status === 'comm_paid').length;

  const statusData = STAGES.map(s => ({
    label: s.label,
    value: jobs.filter(j => j.status === s.key).length,
    color: s.color,
  }));

  const monthMap: Record<string, number> = {};
  jobs.forEach(j => {
    const key = new Date(j.created_at).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    monthMap[key] = (monthMap[key] || 0) + j.commission;
  });
  const commByMonth = Object.entries(monthMap).map(([label, value]) => ({ label, value }));

  const measureMap: Record<string, number> = {};
  jobs.forEach(j => {
    (Array.isArray(j.measures) ? j.measures : []).forEach((m: any) => {
      const name = m.name || String(m);
      measureMap[name] = (measureMap[name] || 0) + 1;
    });
  });
  const measureDist = Object.entries(measureMap).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

  const agentMap: Record<string, { jobs: number; commission: number }> = {};
  jobs.forEach(j => {
    const name = (j.profiles as any)?.name || 'Unknown';
    if (!agentMap[name]) agentMap[name] = { jobs: 0, commission: 0 };
    agentMap[name].jobs += 1;
    agentMap[name].commission += j.commission;
  });
  const topAgents = Object.entries(agentMap).sort((a, b) => b[1].commission - a[1].commission);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading && <Text style={styles.emptyText}>Loading analytics…</Text>}

        <View style={styles.statsRow}>
          <Stat icon={<Icons.clip color={COLORS.LIME} />} label="Total Jobs" value={totalJobs} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.dollar color={COLORS.LIME} />} label="Total Commission" value={`£${totalCommission.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>
        <View style={styles.statsRow}>
          <Stat icon={<Icons.trend color={COLORS.LIME} />} label="Avg per Job" value={`£${avgCommission}`} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.chkcirc color={COLORS.LIME} />} label="Commission Paid" value={paidJobs} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>

        <Card style={styles.chartCard}>
          <Text style={styles.chartTitle}>Commission by Month</Text>
          {commByMonth.length === 0
            ? <Text style={styles.emptyText}>No data yet.</Text>
            : <BarChart data={commByMonth} color={COLORS.LIME} />}
        </Card>

        <Card style={styles.chartCard}>
          <Text style={styles.chartTitle}>Job Status Distribution</Text>
          {statusData.map(s => (
            <PillStat key={s.label} label={s.label} value={s.value} color={s.color} total={totalJobs} />
          ))}
        </Card>

        <Card style={styles.chartCard}>
          <Text style={styles.chartTitle}>Measures Installed</Text>
          {measureDist.length === 0
            ? <Text style={styles.emptyText}>No data yet.</Text>
            : <BarChart data={measureDist} color={COLORS.LIME} />}
        </Card>

        <Card style={styles.agentCard}>
          <Text style={styles.chartTitle}>Top Agents</Text>
          {topAgents.length === 0 && <Text style={styles.emptyText}>No agent data yet.</Text>}
          {topAgents.map(([name, data], i) => (
            <View key={name} style={[styles.agentRow, i > 0 && styles.agentBorder]}>
              <View style={styles.agentAvatar}>
                <Text style={styles.agentAvatarText}>{name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.agentName}>{name}</Text>
                <Text style={styles.agentJobs}>{data.jobs} jobs</Text>
              </View>
              <Text style={styles.agentComm}>£{data.commission.toLocaleString()}</Text>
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
  chartCard: { padding: 18, gap: 14 },
  chartTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  agentCard: { padding: 18 },
  agentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  agentBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  agentAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  agentAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 15 },
  agentName: { fontSize: 14, fontWeight: '700', color: COLORS.WHITE },
  agentJobs: { fontSize: 11, color: '#5a7a9a', marginTop: 2 },
  agentComm: { fontSize: 16, fontWeight: '800', color: COLORS.LIME },
  emptyText: { textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13, padding: 8 },
});
