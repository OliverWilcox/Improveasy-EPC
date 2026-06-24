import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../../src/constants';
import { Card, Badge } from '../../../src/components/UIComponents';
import { Icons } from '../../../src/components/Icons';
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/services/supabase';

type Job = {
  id: string;
  client_name: string;
  address: string;
  measures: any[];
  status: string;
  created_at: string;
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function measureSummary(measures: any[]) {
  if (!Array.isArray(measures) || !measures.length) return '—';
  return measures.map((m: any) => m.name || m).slice(0, 2).join(', ') + (measures.length > 2 ? '…' : '');
}

export default function ReportsScreen() {
  const { session } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchJobs = async () => {
    if (!session?.user) return;
    const { data } = await supabase
      .from('jobs')
      .select('id, client_name, address, measures, status, created_at')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });
    if (data) setJobs(data as Job[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchJobs(); }, [session?.user?.id]));
  const onRefresh = () => { setRefreshing(true); fetchJobs(); };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Card style={styles.reportsCard}>
          {loading && <Text style={styles.emptyText}>Loading reports…</Text>}
          {!loading && jobs.length === 0 && (
            <Text style={styles.emptyText}>No reports yet. Register a property to get started.</Text>
          )}
          {jobs.map((job, index) => {
            const isSent = job.status === 'comm_paid' || job.status === 'completed' || job.status === 'install_booked' || job.status === 'booking_sent';
            const statusColor = isSent ? '#0891b2' : '#d97706';
            const statusBg = isSent ? '#ecfeff' : '#fffbeb';
            const statusLabel = isSent ? 'Sent' : 'Draft';
            return (
              <View key={job.id} style={[styles.reportRow, index < jobs.length - 1 && styles.reportRowBorder]}>
                <View style={styles.reportIcon}>
                  <Icons.file color={COLORS.NAVY} />
                </View>
                <View style={styles.reportInfo}>
                  <Text style={styles.reportClient}>{job.client_name}</Text>
                  <Text style={styles.reportAddress}>{job.address}</Text>
                  <Text style={styles.reportMeasure}>{measureSummary(job.measures)}</Text>
                  <Text style={styles.reportDate}>{formatDate(job.created_at)}</Text>
                </View>
                <View style={styles.reportStatus}>
                  <Badge label={statusLabel} color={statusColor} bg={statusBg} />
                  <Icons.dl color={COLORS.GRAY400} size={14} />
                </View>
              </View>
            );
          })}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.GRAY50 },
  scrollContent: { padding: 16 },
  reportsCard: { padding: 18, overflow: 'hidden' },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  reportRowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.GRAY100 },
  reportIcon: { width: 40, height: 40, borderRadius: 9, backgroundColor: `${COLORS.NAVY}10`, justifyContent: 'center', alignItems: 'center' },
  reportInfo: { flex: 1 },
  reportClient: { fontWeight: '700', color: COLORS.GRAY900, fontSize: 13 },
  reportAddress: { color: COLORS.GRAY400, fontSize: 11, marginTop: 1 },
  reportMeasure: { fontSize: 12, color: COLORS.GRAY600, marginTop: 2 },
  reportDate: { fontSize: 11, color: COLORS.GRAY400, marginTop: 1 },
  reportStatus: { alignItems: 'flex-end', gap: 8 },
  emptyText: { padding: 20, textAlign: 'center', color: COLORS.GRAY400, fontSize: 13 },
});
