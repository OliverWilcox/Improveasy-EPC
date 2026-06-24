import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  created_at: string;
  reference_id?: string;
};

const DC = { backgroundColor: 'transparent', borderColor: '#E3FE0033', shadowColor: 'transparent', elevation: 0 } as const;

const TYPE_META: Record<string, { icon: React.ReactNode; color: string; iconBg: string }> = {
  message:    { icon: <Icons.msg color="#0891b2" size={16} />,      color: '#0891b2', iconBg: '#0891b215' },
  booking:    { icon: <Icons.clock color="#7c3aed" size={16} />,    color: '#7c3aed', iconBg: '#7c3aed15' },
  job_status: { icon: <Icons.clip color={COLORS.LIME} size={16} />, color: COLORS.LIME, iconBg: `${COLORS.LIME}15` },
  commission: { icon: <Icons.dollar color={COLORS.LIME} size={16} />, color: COLORS.LIME, iconBg: `${COLORS.LIME}15` },
  comm_paid:  { icon: <Icons.dollar color="#4ade80" size={16} />,   color: '#4ade80', iconBg: '#4ade8015' },
  new_user:   { icon: <Icons.users color={COLORS.LIME} size={16} />,    color: COLORS.LIME, iconBg: `${COLORS.LIME}15` },
  info:       { icon: <Icons.info color={`${COLORS.WHITE}66`} size={16} />, color: `${COLORS.WHITE}66`, iconBg: `${COLORS.WHITE}08` },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function NotificationsScreen() {
  const { session } = useAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    if (!session?.user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (data) setNotifications(data as Notification[]);
    setLoading(false);
    setRefreshing(false);
  };

  useFocusEffect(useCallback(() => { fetchNotifications(); }, [session?.user?.id]));
  const onRefresh = () => { setRefreshing(true); fetchNotifications(); };

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllRead = async () => {
    if (!session?.user) return;
    await supabase.from('notifications').update({ read: true }).eq('user_id', session.user.id).eq('read', false);
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handlePress = async (n: Notification) => {
    await markRead(n.id);
    switch (n.type) {
      case 'job_status':
      case 'booking':
        if (n.reference_id) {
          router.push(`/(tabs)/jobs/${n.reference_id}` as any);
        } else {
          router.push('/(tabs)/jobs');
        }
        break;
      case 'commission':
      case 'comm_paid':
        router.push('/(tabs)/referrer-code');
        break;
      case 'message':
        router.push('/(tabs)/messages');
        break;
      default:
        break;
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.LIME} />}
      >
        <View style={styles.topRow}>
          <Text style={styles.heading}>Notifications</Text>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={markAllRead} style={styles.markAllBtn} activeOpacity={0.7}>
              <Text style={styles.markAllText}>Mark all read</Text>
              <View style={styles.unreadCountBadge}>
                <Text style={styles.unreadCountText}>{unreadCount}</Text>
              </View>
            </TouchableOpacity>
          )}
        </View>

        {loading && <Text style={styles.emptyText}>Loading…</Text>}
        {!loading && notifications.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🔔</Text>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>You'll hear when your jobs update or commission is released.</Text>
          </View>
        )}

        {notifications.length > 0 && (
          <View style={[styles.listCard, DC]}>
            {notifications.map((n, i) => {
              const meta = TYPE_META[n.type] || TYPE_META.info;
              return (
                <TouchableOpacity
                  key={n.id}
                  onPress={() => handlePress(n)}
                  activeOpacity={0.7}
                  style={[styles.row, i > 0 && styles.rowBorder, !n.read && styles.rowUnread]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: meta.iconBg }]}>
                    {meta.icon}
                  </View>
                  <View style={styles.rowContent}>
                    <View style={styles.rowTop}>
                      <Text style={[styles.rowTitle, !n.read && styles.rowTitleUnread]} numberOfLines={1}>{n.title}</Text>
                      {!n.read && <View style={[styles.dot, { backgroundColor: meta.color }]} />}
                    </View>
                    <Text style={styles.rowBody} numberOfLines={2}>{n.body}</Text>
                    <Text style={styles.rowTime}>{timeAgo(n.created_at)}</Text>
                  </View>
                  <Icons.chevr color={`${COLORS.WHITE}33`} size={12} />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { fontSize: 20, fontWeight: '800', color: COLORS.WHITE },
  markAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  markAllText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },
  unreadCountBadge: { backgroundColor: COLORS.LIME, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  unreadCountText: { color: COLORS.NAVY, fontSize: 10, fontWeight: '800' },
  listCard: { borderRadius: 14, overflow: 'hidden', borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: `${COLORS.WHITE}10` },
  rowUnread: { backgroundColor: `${COLORS.WHITE}05` },
  iconWrap: { width: 36, height: 36, borderRadius: 9, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  rowContent: { flex: 1, gap: 3 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { fontSize: 13, fontWeight: '600', color: `${COLORS.WHITE}cc`, flex: 1 },
  rowTitleUnread: { fontWeight: '800', color: COLORS.WHITE },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowBody: { fontSize: 12, color: `${COLORS.WHITE}66`, lineHeight: 17 },
  rowTime: { fontSize: 11, color: `${COLORS.WHITE}44` },
  emptyText: { textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 13, padding: 40 },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 10 },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.WHITE },
  emptySub: { fontSize: 13, color: `${COLORS.WHITE}66`, textAlign: 'center', lineHeight: 19 },
});
