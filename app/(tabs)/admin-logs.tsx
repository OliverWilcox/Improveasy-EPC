import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Badge } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

type LogLevel = 'all' | 'info' | 'warn';
type Log = { id: string; ts: string; user_email: string; action: string; detail: string; level: string };

const LEVEL_STYLES: Record<string, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  info: { label: 'Info', color: COLORS.LIME, bg: `${COLORS.LIME}20`, icon: <Icons.info color={COLORS.LIME} size={13} /> },
  warn: { label: 'Warning', color: COLORS.LIME, bg: `${COLORS.LIME}20`, icon: <Icons.bell color={COLORS.LIME} size={13} /> },
};

export default function AdminLogsScreen() {
  const [filter, setFilter] = useState<LogLevel>('all');
  const [logs, setLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLogs = async () => {
    const { data } = await supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (data) setLogs(data as Log[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchLogs(); }, []));
  const onRefresh = () => { setRefreshing(true); fetchLogs(); };

  const filtered = filter === 'all' ? logs : logs.filter(l => l.level === filter);
  const infoCount = logs.filter(l => l.level === 'info').length;
  const warnCount = logs.filter(l => l.level === 'warn').length;

  const FILTERS: { key: LogLevel; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: logs.length },
    { key: 'info', label: 'Info', count: infoCount },
    { key: 'warn', label: 'Warning', count: warnCount },
  ];

  function formatTs(ts: string) {
    return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.filterRow}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.pill, filter === f.key && styles.pillActive]}
            >
              <Text style={[styles.pillText, filter === f.key && styles.pillTextActive]}>
                {f.label} ({f.count})
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Card style={styles.logsCard}>
          {loading && <Text style={styles.emptyText}>Loading logs…</Text>}
          {!loading && filtered.length === 0 && (
            <Text style={styles.emptyText}>No logs for this filter.</Text>
          )}
          {filtered.map((log, i) => {
            const lvl = LEVEL_STYLES[log.level] || LEVEL_STYLES.info;
            return (
              <View key={log.id} style={[styles.logRow, i > 0 && styles.logBorder]}>
                <View style={[styles.logIcon, { backgroundColor: lvl.bg }]}>
                  {lvl.icon}
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.logTopRow}>
                    <Text style={styles.logAction}>{log.action}</Text>
                    <Badge label={lvl.label} color={lvl.color} bg={lvl.bg} />
                  </View>
                  <Text style={styles.logDetail}>{log.detail}</Text>
                  <View style={styles.logMeta}>
                    <Text style={styles.logUser}>{log.user_email}</Text>
                    <Text style={styles.logTs}>{formatTs(log.ts)}</Text>
                  </View>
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
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  filterRow: { flexDirection: 'row', gap: 8 },
  pill: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)' },
  pillActive: { backgroundColor: `${COLORS.LIME}22`, borderColor: COLORS.LIME },
  pillText: { fontSize: 12, fontWeight: '600', color: `${COLORS.WHITE}66` },
  pillTextActive: { color: COLORS.LIME },
  logsCard: { overflow: 'hidden' },
  logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  logBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  logIcon: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  logTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logAction: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  logDetail: { fontSize: 12, color: '#8ba3bc', lineHeight: 17 },
  logMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  logUser: { fontSize: 11, color: '#5a7a9a' },
  logTs: { fontSize: 11, color: '#5a7a9a' },
  emptyText: { padding: 28, textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 14 },
});
