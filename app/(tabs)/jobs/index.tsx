import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, STAGES } from '../../../src/constants';
import { Badge } from '../../../src/components/UIComponents';
import { Icons } from '../../../src/components/Icons';
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/services/supabase';

const DC = { backgroundColor: 'transparent', borderColor: '#E3FE0033', shadowColor: 'transparent', elevation: 0 } as const;

type Job = {
  id: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  address: string;
  measures: any[];
  total_saving: number;
  commission: number;
  status: string;
  created_at: string;
  profiles?: { name: string };
};

type DateRange = 'month' | '3months' | 'all';
type StatusFilter = 'all' | string;

const DATE_FILTERS: { key: DateRange; label: string }[] = [
  { key: 'month',   label: 'This Month' },
  { key: '3months', label: 'Last 3 Months' },
  { key: 'all',     label: 'All Time' },
];

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all',            label: 'All' },
  { key: 'active',         label: 'Active' },
  { key: 'booking_sent',   label: 'Call Booked' },
  { key: 'install_booked', label: 'Install Booked' },
  { key: 'no_response',    label: 'No Response' },
  { key: 'completed',      label: 'Completed' },
  { key: 'comm_paid',      label: 'Released' },
  { key: 'closed',         label: 'Closed' },
];

const ACTIVE_STATUSES = ['lead_created', 'booking_sent', 'install_booked'];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function DarkStat({ label, value, accent }: { label: string; value: string | number; accent: string }) {
  return (
    <View style={[styles.dStat, DC]}>
      <Text style={[styles.dStatVal, { color: accent }]}>{value}</Text>
      <Text style={styles.dStatLabel}>{label}</Text>
    </View>
  );
}

export default function JobsScreen() {
  const router = useRouter();
  const { session, user, profile } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateRange>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const fetchJobs = async () => {
    if (!session?.user) return;
    let query = supabase
      .from('jobs')
      .select(isAdmin ? '*, profiles(name)' : '*')
      .order('created_at', { ascending: false });
    if (!isAdmin) query = query.eq('user_id', session.user.id);
    const { data } = await query;
    if (data) setJobs(data as Job[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchJobs(); }, [session?.user?.id]));

  const onRefresh = () => { setRefreshing(true); fetchJobs(); };

  const displayJobs = useMemo(() => {
    let result = jobs;

    // Date range filter
    if (dateFilter !== 'all') {
      const now = Date.now();
      const cutoff = dateFilter === 'month'
        ? new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
        : now - 90 * 24 * 60 * 60 * 1000;
      result = result.filter(j => new Date(j.created_at).getTime() >= cutoff);
    }

    // Status filter
    if (statusFilter !== 'all') {
      if (statusFilter === 'active') {
        result = result.filter(j => ACTIVE_STATUSES.includes(j.status));
      } else {
        result = result.filter(j => j.status === statusFilter);
      }
    }

    // Search filter
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(j =>
        j.client_name.toLowerCase().includes(q) ||
        j.address.toLowerCase().includes(q)
      );
    }

    return result;
  }, [jobs, dateFilter, statusFilter, search]);

  const activeCount = jobs.filter(j => ACTIVE_STATUSES.includes(j.status)).length;
  const completed = jobs.filter(j => j.status === 'completed' || j.status === 'comm_paid').length;
  const released = jobs.filter(j => j.status === 'comm_paid').reduce((sum, j) => sum + j.commission, 0);
  const potential = jobs.filter(j => !['comm_paid', 'no_response', 'closed'].includes(j.status)).reduce((sum, j) => sum + j.commission, 0);

  const measureSummary = (measures: any[]) => {
    if (!Array.isArray(measures) || !measures.length) return '';
    return measures.map((m: any) => m.name || m).join(', ');
  };

  if (profile?.status === 'pending') {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <Text style={{ fontSize: 40, marginBottom: 16 }}>⏳</Text>
          <Text style={{ fontSize: 20, fontWeight: '800', color: COLORS.WHITE, textAlign: 'center', marginBottom: 8 }}>Account Awaiting Approval</Text>
          <Text style={{ fontSize: 14, color: `${COLORS.WHITE}66`, textAlign: 'center', lineHeight: 20 }}>
            Job tracking will be available once an admin approves your account.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.LIME} />}
      >
        {/* Stats 2x2 grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statsRow}>
            <DarkStat label="Total Jobs" value={jobs.length} accent="#7ab8f5" />
            <DarkStat label="Active Jobs" value={activeCount} accent="#0891b2" />
          </View>
          <View style={styles.statsRow}>
            <DarkStat label="Completed" value={completed} accent="#4ade80" />
            <DarkStat label="Released" value={`£${released.toLocaleString()}`} accent={COLORS.LIME} />
          </View>
          <DarkStat label="Pending Commission" value={`£${potential.toLocaleString()}`} accent="#f59e0b" />
        </View>

        {/* Search bar */}
        <View style={styles.searchWrap}>
          <Icons.search color={`${COLORS.WHITE}44`} size={16} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or address…"
            placeholderTextColor={`${COLORS.WHITE}44`}
            style={styles.searchInput}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>

        {/* Date range filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {DATE_FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setDateFilter(f.key)}
              activeOpacity={0.7}
              style={[styles.filterChip, dateFilter === f.key && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, dateFilter === f.key && styles.filterChipTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Status filter tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusTabRow}>
          {STATUS_FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setStatusFilter(f.key)}
              activeOpacity={0.7}
              style={[styles.statusTab, statusFilter === f.key && styles.statusTabActive]}
            >
              <Text style={[styles.statusTabText, statusFilter === f.key && styles.statusTabTextActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Jobs list */}
        <View style={[styles.jobsCard, DC]}>
          {loading && <Text style={styles.emptyText}>Loading jobs…</Text>}
          {!loading && displayJobs.length === 0 && (
            <Text style={styles.emptyText}>
              {search.trim() ? 'No jobs match your search.' : 'No jobs found.'}
            </Text>
          )}
          {displayJobs.map((job, index) => {
            const stage = STAGES.find(s => s.key === job.status);
            const measures = measureSummary(job.measures);
            return (
              <TouchableOpacity
                key={job.id}
                activeOpacity={0.7}
                onPress={() => router.push(`/(tabs)/jobs/${job.id}` as any)}
                style={[styles.jobRow, index < displayJobs.length - 1 && styles.jobRowBorder]}
              >
                <View style={styles.jobAvatar}>
                  <Text style={styles.jobAvatarText}>{job.client_name[0]}</Text>
                </View>
                <View style={styles.jobInfo}>
                  <Text style={styles.jobClient}>{job.client_name}</Text>
                  <Text style={styles.jobAddress}>{job.address}</Text>
                  {measures ? <Text style={styles.jobMeasure} numberOfLines={1}>{measures}</Text> : null}
                  <Text style={styles.jobDate}>
                    {formatDate(job.created_at)}{isAdmin && job.profiles?.name ? ` · ${job.profiles.name}` : ''}
                  </Text>
                </View>
                <View style={styles.jobDetails}>
                  {stage && <Badge label={stage.label} color={stage.color} bg={stage.bg} />}
                  <Text style={styles.jobCommission}>£{job.commission}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 24 },

  statsGrid: { gap: 10 },
  statsRow: { flexDirection: 'row', gap: 10 },
  dStat: { flex: 1, padding: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 4 },
  dStatVal: { fontSize: 22, fontWeight: '900' },
  dStatLabel: { fontSize: 10, color: `${COLORS.WHITE}55`, fontWeight: '600', textAlign: 'center' },

  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', paddingHorizontal: 12, gap: 8, height: 44 },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.WHITE },

  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 0 },
  filterChip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderColor: `${COLORS.WHITE}20`, backgroundColor: 'transparent' },
  filterChipActive: { borderColor: COLORS.LIME, backgroundColor: `${COLORS.LIME}18` },
  filterChipText: { fontSize: 12, fontWeight: '600', color: `${COLORS.WHITE}66` },
  filterChipTextActive: { color: COLORS.LIME },

  statusTabRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 0 },
  statusTab: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: `${COLORS.WHITE}15`, backgroundColor: 'transparent' },
  statusTabActive: { backgroundColor: `${COLORS.WHITE}12`, borderColor: `${COLORS.WHITE}30` },
  statusTabText: { fontSize: 11, fontWeight: '600', color: `${COLORS.WHITE}44` },
  statusTabTextActive: { color: COLORS.WHITE },

  jobsCard: { borderRadius: 14, overflow: 'hidden', borderWidth: 1 },
  jobRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  jobRowBorder: { borderBottomWidth: 1, borderBottomColor: `${COLORS.WHITE}10` },
  jobAvatar: { width: 40, height: 40, borderRadius: 9, backgroundColor: `${COLORS.LIME}20`, justifyContent: 'center', alignItems: 'center' },
  jobAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 14 },
  jobInfo: { flex: 1 },
  jobClient: { fontWeight: '700', color: COLORS.WHITE, fontSize: 13 },
  jobAddress: { color: `${COLORS.WHITE}55`, fontSize: 11, marginTop: 1 },
  jobMeasure: { fontSize: 12, color: `${COLORS.WHITE}77`, marginTop: 2 },
  jobDate: { fontSize: 11, color: `${COLORS.WHITE}44`, marginTop: 1 },
  jobDetails: { alignItems: 'flex-end', gap: 4 },
  jobCommission: { fontWeight: '800', color: COLORS.LIME, fontSize: 15 },
  emptyText: { padding: 24, textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13 },
});
