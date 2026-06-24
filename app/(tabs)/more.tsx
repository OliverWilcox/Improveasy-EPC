import React, { useState, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Image, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { COLORS } from '../../src/constants';
import { Badge, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';
import { useRouter } from 'expo-router';
import { supabase } from '../../src/services/supabase';

const DC = { backgroundColor: 'transparent', borderColor: '#E3FE0033', shadowColor: 'transparent', elevation: 0 } as const;

function toTitleCase(str: string): string {
  if (!str) return str;
  return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

export default function AccountScreen() {
  const { user, profile, session, signOut, refreshProfile } = useAuth();
  const isAdmin = user?.role === 'admin';
  const avatarUrl = useMemo(
    () => profile?.logo_url ? `${profile.logo_url}?t=${Date.now()}` : null,
    [profile?.logo_url]
  );
  const router = useRouter();

  const [totalUsers, setTotalUsers] = useState(0);
  const [totalJobs, setTotalJobs] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [logCount, setLogCount] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [linkedBusiness, setLinkedBusiness] = useState<{ name: string; email: string } | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [localLogoUri, setLocalLogoUri] = useState<string | null>(null);

  const displayLogoUri = localLogoUri || avatarUrl;

  const fetchStats = useCallback(async () => {
    if (!isAdmin) return;
    const [usersRes, jobsRes, pendingRes, logsRes, ticketsRes] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).neq('role', 'admin'),
      supabase.from('jobs').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('activity_logs').select('id', { count: 'exact', head: true }),
      supabase.from('support_tickets').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    ]);
    if (usersRes.count !== null) setTotalUsers(usersRes.count);
    if (jobsRes.count !== null) setTotalJobs(jobsRes.count);
    if (pendingRes.count !== null) setPendingCount(pendingRes.count);
    if (logsRes.count !== null) setLogCount(logsRes.count);
    if (ticketsRes.count !== null) setOpenTickets(ticketsRes.count);
  }, [isAdmin]);

  useFocusEffect(useCallback(() => {
    fetchStats();
    if (session?.user) {
      supabase.from('notifications').select('id', { count: 'exact', head: true })
        .eq('user_id', session.user.id).eq('read', false)
        .then(({ count }) => { if (count !== null) setUnreadNotifs(count); });
    }
    if (!isAdmin && profile?.business_id) {
      supabase.from('profiles').select('name, email, business').eq('id', profile.business_id).single()
        .then(({ data }) => { if (data) setLinkedBusiness({ name: data.business || data.name, email: data.email }); });
    }
  }, [fetchStats, session?.user?.id, isAdmin, profile?.business_id]));

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', onPress: signOut, style: 'destructive' },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? Any pending commission will be permanently lost and cannot be recovered. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            if (!session?.user) return;
            await supabase.from('profiles').update({ status: 'deleted' as any }).eq('id', session.user.id);
            await signOut();
          },
        },
      ]
    );
  };

  const uploadImage = async (uri: string) => {
    if (!session?.user) return;
    setUploadingLogo(true);
    const ext = (uri.split('.').pop() ?? 'jpg').toLowerCase().replace(/\?.*$/, '');
    const filePath = `${session.user.id}/logo.${ext}`;
    let fileData: Uint8Array;
    try {
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' as any });
      const binaryString = atob(base64);
      fileData = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) fileData[i] = binaryString.charCodeAt(i);
    } catch {
      setUploadingLogo(false);
      Alert.alert('Upload Failed', 'Could not read the image file.');
      return;
    }
    const { error } = await supabase.storage.from('logos').upload(filePath, fileData, { upsert: true, contentType: `image/${ext}` });
    if (error) { setUploadingLogo(false); Alert.alert('Upload Failed', error.message); return; }
    const { data: { publicUrl } } = supabase.storage.from('logos').getPublicUrl(filePath);
    await supabase.from('profiles').update({ logo_url: publicUrl }).eq('id', session.user.id);
    setLocalLogoUri(`${publicUrl}?t=${Date.now()}`);
    await refreshProfile();
    setUploadingLogo(false);
  };

  const handleAvatarTap = () => {
    Alert.alert('Update Photo', 'Choose how to update your profile photo', [
      {
        text: 'Take Photo',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permission Required', 'Please allow camera access.'); return; }
          const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.8 });
          if (!result.canceled && result.assets.length) await uploadImage(result.assets[0].uri);
        },
      },
      {
        text: 'Choose from Library',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permission Required', 'Please allow photo library access.'); return; }
          const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'Images' as any, allowsEditing: true, aspect: [1, 1], quality: 0.8 });
          if (!result.canceled && result.assets.length) await uploadImage(result.assets[0].uri);
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const tradeRole = profile?.trade_role;
  const roleBadgeLabel = isAdmin ? 'Admin' : (tradeRole || 'User');
  const roleBadgeColor = isAdmin ? COLORS.LIME : COLORS.LIME;
  const roleBadgeBg = isAdmin ? `${COLORS.LIME}20` : `${COLORS.LIME}20`;

  const userOptions = [
    { icon: <Icons.users color={COLORS.LIME} />, label: 'Account Settings', onPress: () => router.push({ pathname: '/(tabs)/account-settings', params: { from: 'more' } }) },
    { icon: <Icons.bell color={COLORS.LIME} />, label: 'Notifications', badge: unreadNotifs, onPress: () => router.push({ pathname: '/(tabs)/notifications', params: { from: 'more' } }) },
    { icon: <Icons.shield color={COLORS.LIME} />, label: 'Privacy & Security', onPress: () => router.push({ pathname: '/(tabs)/privacy', params: { from: 'more' } }) },
    { icon: <Icons.dollar color={COLORS.LIME} />, label: 'Commissions', onPress: () => router.push('/(tabs)/referrer-code') },
    { icon: <Icons.msg color={COLORS.LIME} />, label: 'Messages', onPress: () => router.push('/(tabs)/messages') },
    { icon: <Icons.file color={COLORS.LIME} />, label: 'Support Tickets', onPress: () => router.push('/(tabs)/support-tickets') },
  ];

  const adminOptions = [
    { icon: <Icons.card color={COLORS.LIME} />,    label: 'Pricing',           count: null,               onPress: () => router.push({ pathname: '/(tabs)/admin-pricing', params: { from: 'more' } }) },
    { icon: <Icons.file color={COLORS.LIME} />,    label: 'Tickets',           count: openTickets || null, onPress: () => router.push({ pathname: '/(tabs)/admin-tickets', params: { from: 'more' } }) },
    { icon: <Icons.log color={COLORS.LIME} />,     label: 'Activity Logs',     count: logCount || null,   onPress: () => router.push({ pathname: '/(tabs)/admin-logs', params: { from: 'more' } }) },
    { icon: <Icons.clock color={COLORS.LIME} />,   label: 'Call Availability', count: null,               onPress: () => router.push({ pathname: '/(tabs)/admin-bookings', params: { from: 'more' } }) },
  ];

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Profile card */}
        <View style={[styles.profileCard, DC]}>
          <TouchableOpacity onPress={handleAvatarTap} activeOpacity={0.8} style={styles.avatarWrap}>
            <View style={styles.avatar}>
              {uploadingLogo ? (
                <ActivityIndicator color={COLORS.LIME} />
              ) : displayLogoUri ? (
                <Image source={{ uri: displayLogoUri }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{user?.name?.[0] || 'U'}</Text>
              )}
            </View>
            <View style={styles.avatarCameraOverlay}>
              <Icons.upload color={COLORS.NAVY} size={11} />
            </View>
          </TouchableOpacity>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{toTitleCase(user?.name || 'User')}</Text>
            <Text style={styles.profileBusiness}>{user?.business}</Text>
            <Badge label={roleBadgeLabel} color={roleBadgeColor} bg={roleBadgeBg} />
          </View>
        </View>

        {!isAdmin && linkedBusiness && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Business</Text>
            <TouchableOpacity activeOpacity={0.7} style={[styles.optionCard, DC]}>
              <View style={[styles.optionIcon, { backgroundColor: `${COLORS.LIME}20` }]}>
                <Icons.users color={COLORS.LIME} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bizName}>{linkedBusiness.name}</Text>
                <Text style={styles.bizEmail}>{linkedBusiness.email}</Text>
              </View>
              <Badge label="Linked" color={COLORS.LIME} bg={`${COLORS.LIME}18`} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          {userOptions.map((option: any) => (
            <TouchableOpacity key={option.label} onPress={option.onPress} activeOpacity={0.7}>
              <View style={[styles.optionCard, DC]}>
                <View style={styles.optionIcon}>{option.icon}</View>
                <Text style={styles.optionLabel}>{option.label}</Text>
                {option.badge > 0 && (
                  <View style={styles.notifBadge}>
                    <Text style={styles.notifBadgeText}>{option.badge}</Text>
                  </View>
                )}
                <Icons.chevr color={`${COLORS.WHITE}44`} size={12} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {isAdmin && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Admin Panel</Text>
            <View style={styles.statsRow}>
              <TouchableOpacity activeOpacity={0.7} onPress={() => router.push({ pathname: '/(tabs)/admin-users', params: { from: 'more' } })} style={{ flex: 1 }}>
                <View style={[styles.statCard, DC]}>
                  <Icons.users color={COLORS.LIME} />
                  <Text style={[styles.statVal, { color: COLORS.LIME }]}>{totalUsers}</Text>
                  <Text style={styles.statLbl}>Total Users</Text>
                </View>
              </TouchableOpacity>
              <View style={[styles.statCard, DC, { flex: 1 }]}>
                <Icons.clip color={COLORS.LIME} />
                <Text style={[styles.statVal, { color: COLORS.LIME }]}>{totalJobs}</Text>
                <Text style={styles.statLbl}>Total Jobs</Text>
              </View>
            </View>
            <View style={styles.statsRow}>
              <View style={[styles.statCard, DC, { flex: 1 }]}>
                <Icons.chkcirc color={COLORS.LIME} />
                <Text style={[styles.statVal, { color: COLORS.LIME }]}>{pendingCount}</Text>
                <Text style={styles.statLbl}>Pending Approvals</Text>
              </View>
            </View>
            <View style={styles.adminGrid}>
              {Array.from({ length: Math.ceil(adminOptions.length / 2) }, (_, ri) =>
                adminOptions.slice(ri * 2, ri * 2 + 2)
              ).map((row, ri) => (
                <View key={ri} style={styles.adminRow}>
                  {row.map(option => (
                    <TouchableOpacity key={option.label} onPress={option.onPress} activeOpacity={0.7} style={styles.adminCardWrap}>
                      <View style={[styles.adminCard, DC]}>
                        {option.count != null && (
                          <View style={styles.adminBadge}>
                            <Text style={styles.adminBadgeText}>{option.count}</Text>
                          </View>
                        )}
                        <View style={styles.adminIcon}>
                          {option.icon}
                        </View>
                        <Text style={styles.adminLabel}>{option.label}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={[styles.aboutCard, DC]}>
            <Text style={styles.aboutLabel}>Version</Text>
            <Text style={styles.aboutValue}>1.0.0</Text>
          </View>
          <View style={[styles.aboutCard, DC, { marginTop: 8 }]}>
            <Text style={styles.aboutLabel}>© 2026 Improveasy Ltd</Text>
          </View>
        </View>

        <TouchableOpacity onPress={handleLogout} activeOpacity={0.7}>
          <View style={[styles.logoutCard, DC]}>
            <Icons.logout color="#ef4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </View>
        </TouchableOpacity>

        {!isAdmin && (
          <TouchableOpacity onPress={handleDeleteAccount} activeOpacity={0.7}>
            <View style={styles.deleteBtn}>
              <Icons.trash color="#ef4444" size={14} />
              <Text style={styles.deleteText}>Delete Account</Text>
            </View>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 20, paddingBottom: 40 },

  profileCard: { padding: 20, flexDirection: 'row', gap: 14, alignItems: 'center', borderRadius: 14, borderWidth: 1 },
  avatarWrap: { position: 'relative' },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#0d3366', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 2, borderColor: `${COLORS.LIME}44` },
  avatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 26 },
  avatarImage: { width: 64, height: 64, borderRadius: 32 },
  avatarCameraOverlay: { position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.LIME, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: COLORS.NAVY },
  profileInfo: { flex: 1, gap: 4 },
  profileName: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  profileBusiness: { fontSize: 13, color: `${COLORS.WHITE}66` },

  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, marginBottom: 2 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { padding: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center', gap: 6, minHeight: 88, justifyContent: 'center' },
  statVal: { fontSize: 22, fontWeight: '900' },
  statLbl: { fontSize: 10, color: `${COLORS.WHITE}55`, fontWeight: '600', textAlign: 'center' },

  optionCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, borderWidth: 1, marginBottom: 8 },
  optionIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: `${COLORS.LIME}15`, justifyContent: 'center', alignItems: 'center' },
  optionLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: COLORS.WHITE },
  notifBadge: { backgroundColor: COLORS.LIME, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, marginRight: 4 },
  notifBadgeText: { color: COLORS.NAVY, fontSize: 11, fontWeight: '700' },

  bizName: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  bizEmail: { fontSize: 12, color: `${COLORS.WHITE}55`, marginTop: 2 },

  adminGrid: { gap: 10, marginTop: 4 },
  adminRow: { flexDirection: 'row', gap: 10 },
  adminCardWrap: { flex: 1 },
  adminCard: { padding: 16, alignItems: 'center', gap: 8, flex: 1, borderRadius: 14, borderWidth: 1 },
  adminIcon: { width: 44, height: 44, borderRadius: 11, backgroundColor: `${COLORS.LIME}18`, justifyContent: 'center', alignItems: 'center' },
  adminLabel: { fontSize: 11, fontWeight: '700', color: COLORS.WHITE, textAlign: 'center', lineHeight: 14 },
  adminBadge: { position: 'absolute', top: 8, right: 8, paddingVertical: 2, paddingHorizontal: 6, borderRadius: 10, backgroundColor: COLORS.LIME },
  adminBadgeText: { color: COLORS.NAVY, fontSize: 10, fontWeight: '700' },

  aboutCard: { padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 12, borderWidth: 1 },
  aboutLabel: { fontSize: 13, color: `${COLORS.WHITE}66` },
  aboutValue: { fontSize: 13, fontWeight: '600', color: COLORS.WHITE },

  logoutCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  logoutText: { fontSize: 14, fontWeight: '700', color: '#ef4444' },
  deleteBtn: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: -8 },
  deleteText: { fontSize: 13, color: '#ef4444', fontWeight: '600' },
});
