import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Share, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { COLORS, STAGES } from '../../src/constants';
import { Badge, Button, SectionHeader } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { CheckmarkIcon } from '../../src/components/svg/CheckmarkIcon';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';
import { sendEmail } from '../../src/services/email';

type DbMessage = { id: string; user_id: string | null; from_name: string; subject: string; body: string; read: boolean; allow_replies: boolean; created_at: string; type: string | null };
type DbJob = { id: string; client_name: string; address: string; commission: number; status: string; created_at: string; profiles?: { name: string } };
type DbLog = { id: string; action: string; detail: string; user_email: string; ts: string; level: string };

// Dark card style used throughout
const DC = { backgroundColor: 'transparent', borderColor: '#E3FE0033', shadowColor: 'transparent', elevation: 0 } as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function toTitleCase(str: string): string {
  if (!str) return str;
  return str.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning,';
  if (h < 18) return 'Good afternoon,';
  return 'Good evening,';
}

// Simple dark stat card
function DarkStat({ icon, label, value, accent, style }: { icon: React.ReactNode; label: string; value: string | number; accent: string; style?: any }) {
  return (
    <View style={[styles.dStatCard, DC, style]}>
      <View style={[styles.dStatIcon, { backgroundColor: `${accent}22` }]}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.dStatValue, { color: accent }]}>{value}</Text>
        <Text style={styles.dStatLabel} numberOfLines={2}>{label}</Text>
      </View>
    </View>
  );
}

// Earnings calculator mini widget
function EarningsCalc({ style }: { style?: any }) {
  const [count, setCount] = useState(5);
  const potential = count * 600;
  return (
    <View style={[styles.calcBox, DC, style]}>
      <Text style={styles.calcTitle}>💰 Earnings Potential</Text>
      <Text style={styles.calcSub}>How many properties this month?</Text>
      <View style={styles.calcRow}>
        <TouchableOpacity onPress={() => setCount(c => Math.max(1, c - 1))} style={styles.calcBtn} activeOpacity={0.7}>
          <Text style={styles.calcBtnText}>−</Text>
        </TouchableOpacity>
        <View style={styles.calcNumBox}>
          <Text style={styles.calcNum}>{count}</Text>
          <Text style={styles.calcNumLabel}>properties</Text>
        </View>
        <TouchableOpacity onPress={() => setCount(c => Math.min(30, c + 1))} style={styles.calcBtn} activeOpacity={0.7}>
          <Text style={styles.calcBtnText}>+</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.calcResult}>
        <Text style={styles.calcResultLabel}>You could earn up to</Text>
        <Text style={styles.calcResultValue}>£{potential.toLocaleString()}</Text>
        <Text style={styles.calcResultSub}>based on typical measure mix</Text>
      </View>
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { user, profile, session, refreshProfile } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isPending = profile?.status === 'pending';

  const [jobs, setJobs] = useState<DbJob[]>([]);
  const [messages, setMessages] = useState<DbMessage[]>([]);
  const [pendingProfiles, setPendingProfiles] = useState<any[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [recentLogs, setRecentLogs] = useState<DbLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [tickedItems, setTickedItems] = useState<Set<string>>(new Set());


  const fetchData = useCallback(async () => {
    if (!session?.user) return;
    const jobSelect = isAdmin
      ? 'id,client_name,address,commission,status,created_at,profiles(name)'
      : 'id,client_name,address,commission,status,created_at';
    let jobQuery = supabase.from('jobs').select(jobSelect).order('created_at', { ascending: false });
    if (!isAdmin) jobQuery = jobQuery.eq('user_id', session.user.id);
    const [msgRes, jobRes] = await Promise.all([
      supabase.from('messages').select('*').or(`user_id.eq.${session.user.id},user_id.is.null`).order('created_at', { ascending: false }),
      jobQuery,
    ]);
    if (msgRes.data) setMessages(msgRes.data as DbMessage[]);
    if (jobRes.data) setJobs(jobRes.data as DbJob[]);

    if (isAdmin) {
      const [pendingRes, usersRes, logsRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('status', 'pending'),
        supabase.from('profiles').select('id', { count: 'exact', head: true }).neq('role', 'admin'),
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(5),
      ]);
      if (pendingRes.data) setPendingProfiles(pendingRes.data);
      if (usersRes.count !== null) setTotalUsers(usersRes.count);
      if (logsRes.data) setRecentLogs(logsRes.data as DbLog[]);
    }
    setRefreshing(false);
  }, [session?.user?.id, isAdmin]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  // Pull-to-refresh
  const onRefresh = useCallback(() => { setRefreshing(true); fetchData(); }, [fetchData]);

  // Poll for approval every 60 seconds when pending
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!isPending || !session?.user) return;
    pollRef.current = setInterval(async () => {
      await refreshProfile();
    }, 60000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [isPending, session?.user?.id]);

  const earned = jobs.filter(j => j.status === 'comm_paid').reduce((a, j) => a + j.commission, 0);
  const potential = jobs.filter(j => j.status !== 'comm_paid' && j.status !== 'no_response' && j.status !== 'closed').reduce((a, j) => a + j.commission, 0);
  const active = jobs.filter(j => !['comm_paid', 'no_response', 'closed', 'completed'].includes(j.status)).length;
  const unread = messages.filter(m => !m.read && m.user_id !== null).length;

  // Set header right — notifications bell
  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => router.push({ pathname: '/(tabs)/notifications', params: { from: 'index' } })}
          activeOpacity={0.7}
          style={styles.bellBtn}
        >
          <Icons.bell color={COLORS.WHITE} size={20} />
          {unread > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          )}
        </TouchableOpacity>
      ),
    });
  }, [unread]);


  const shareWhatsApp = async () => {
    try {
      await Share.share({
        message: "I just signed up to Improveasy — you can earn commission every time a customer gets energy upgrades installed. Worth a look: https://www.improveasy.com/app",
      });
    } catch { /* ignore */ }
  };

  // Admin totals
  const totalCommission = jobs.reduce((s, j) => s + j.commission, 0);

  const handleApprove = async (profileId: string) => {
    const p = pendingProfiles.find(x => x.id === profileId);
    if (!p) return;
    const { error } = await supabase.from('profiles').update({ status: 'approved' }).eq('id', profileId);
    if (!error) {
      sendEmail({ type: 'approval', to: p.email, name: p.name, firstName: p.first_name || p.name?.split(' ')[0], referrerCode: p.referrer_code });
      setPendingProfiles(prev => prev.filter(x => x.id !== profileId));
      Alert.alert('Approved', `${p.name} has been approved.`);
    }
  };

  const handleDecline = (profileId: string) => {
    const p = pendingProfiles.find(x => x.id === profileId);
    if (!p) return;
    Alert.alert('Decline Application', `Decline ${p.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Decline', style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('profiles').update({ status: 'declined' }).eq('id', profileId);
          if (!error) {
            sendEmail({ type: 'decline', to: p.email, name: p.name });
            setPendingProfiles(prev => prev.filter(x => x.id !== profileId));
          }
        },
      },
    ]);
  };


  // Pending checklist items
  const CHECKLIST = [
    { key: 'guide',    text: 'Read the how-to guide and learn how to earn the most commission', onPress: () => router.push({ pathname: '/(tabs)/guide' as any, params: { from: 'index' } }) },
    { key: 'messages', text: 'Check your messages for any communications from Improveasy', onPress: () => router.push('/(tabs)/messages') },
    { key: 'profile',  text: 'Review your profile details and upload your business logo', onPress: () => router.push({ pathname: '/(tabs)/account-settings', params: { from: 'index' } }) },
    { key: 'bank',     text: 'Add your bank details so you can receive commission payments', onPress: () => router.push({ pathname: '/(tabs)/account-settings', params: { from: 'index' } }) },
    { key: 'notifs',   text: 'Enable push notifications for instant job and commission updates', onPress: () => router.push({ pathname: '/(tabs)/account-settings', params: { from: 'index' } }) },
    { key: 'share',    text: 'Invite a colleague or fellow assessor to join Improveasy', onPress: shareWhatsApp },
  ];

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.LIME} />}
      >

        {/* Welcome banner */}
        <View style={styles.welcomeBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.welcomeGreeting}>{getGreeting()}</Text>
            <Text style={styles.welcomeName}>{toTitleCase(user?.name || 'User')} 👋</Text>
            <Text style={styles.welcomeBusiness}>{user?.business}</Text>
          </View>
          <View style={styles.commissionBadge}>
            <Text style={styles.commissionLabel}>Commission Released</Text>
            <Text style={styles.commissionValue}>£{earned.toLocaleString()}</Text>
            <Text style={styles.commissionPotential}>£{potential.toLocaleString()} potential</Text>
          </View>
        </View>

        {/* Register Property card */}
        <View style={[styles.registerCard, isPending && styles.registerCardDisabled]}>
          <View style={styles.registerCardContent}>
            <Icons.zap color={isPending ? COLORS.GRAY400 : COLORS.LIME} size={26} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.registerCardTitle, isPending && styles.registerCardTitleDisabled]}>Register Property</Text>
              <Text style={styles.registerCardSub}>
                {isPending ? 'Available once your account is approved' : 'Earn commission — register a property now'}
              </Text>
            </View>
          </View>
          {isPending ? (
            <View style={styles.pendingLockBtn}>
              <Icons.shield color={COLORS.GRAY400} size={14} />
              <Text style={styles.pendingLockBtnText}>Account Pending Approval</Text>
            </View>
          ) : (
            <Button onPress={() => router.push('/(tabs)/epc')} variant="primary" full size="lg">
              Register Property
            </Button>
          )}
        </View>

        {/* Pending approval banner */}
        {isPending && (
          <View style={styles.pendingBanner}>
            <View style={styles.pendingBannerIcon}>
              <Icons.clock color="#d97706" size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pendingBannerTitle}>Account Awaiting Approval</Text>
              <Text style={styles.pendingBannerSub}>Our team is reviewing your application — usually within 60 minutes. You'll be notified once approved.</Text>
            </View>
          </View>
        )}

        {/* Pending state: Things to do */}
        {isPending && (
          <>
            <View style={[styles.checklistBox, DC]}>
              <Text style={styles.checklistTitle}>Get set up while you wait</Text>
              {CHECKLIST.map((item) => {
                const ticked = tickedItems.has(item.key);
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={styles.checklistRow}
                    activeOpacity={0.7}
                    onPress={() => {
                      setTickedItems(prev => new Set(prev).add(item.key));
                      item.onPress();
                    }}
                  >
                    <View style={[styles.checkCircle, ticked && styles.checkCircleDone]}>
                      {ticked && <CheckmarkIcon size={14} color={COLORS.NAVY} />}
                    </View>
                    <Text style={styles.checkText}>{item.text}</Text>
                    <Icons.chevr color={`${COLORS.WHITE}44`} size={12} />
                  </TouchableOpacity>
                );
              })}
            </View>

            <EarningsCalc />

            {/* WhatsApp referral */}
            <TouchableOpacity onPress={shareWhatsApp} activeOpacity={0.85} style={[styles.waBox, DC]}>
              <Text style={styles.waEmoji}>💬</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.waTitle}>Know someone who'd like to earn commission?</Text>
                <Text style={styles.waSub}>Invite them via WhatsApp</Text>
              </View>
              <View style={styles.waBtn}>
                <Text style={styles.waBtnText}>Share</Text>
              </View>
            </TouchableOpacity>
          </>
        )}

        {/* First property prompt — show to approved users with 0 jobs */}
        {!isPending && !isAdmin && jobs.length === 0 && (
          <View style={[styles.firstPropBox, DC]}>
            <Text style={styles.firstPropEmoji}>🏠</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.firstPropTitle}>Register your first property to start earning</Text>
              <Text style={styles.firstPropSub}>Tap the button above to get started</Text>
            </View>
          </View>
        )}

        {/* Active earnings calculator */}
        {!isPending && <EarningsCalc style={{ marginTop: 0 }} />}

        {/* ── Admin-only section ── */}
        {isAdmin && (
          <>
            <View style={styles.statsRow}>
              <TouchableOpacity activeOpacity={0.7} onPress={() => router.push('/(tabs)/admin-users')} style={{ flex: 1 }}>
                <DarkStat icon={<Icons.users color={COLORS.LIME} />} label="Total Users" value={totalUsers} accent={COLORS.LIME} />
              </TouchableOpacity>
              <DarkStat icon={<Icons.dollar color={COLORS.LIME} />} label="Commission" value={`£${totalCommission.toLocaleString()}`} accent={COLORS.LIME} />
            </View>
            <View style={styles.statsRow}>
              <DarkStat icon={<Icons.chkcirc color={COLORS.LIME} size={20} />} label="Pending" value={pendingProfiles.length} accent={COLORS.LIME} />
              <DarkStat icon={<Icons.clip color={COLORS.LIME} />} label="All Jobs" value={jobs.length} accent={COLORS.LIME} />
            </View>

            {pendingProfiles.length > 0 && (
              <>
                <View style={styles.adminSectionHeader}>
                  <Text style={styles.adminSectionTitle}>Pending Approvals</Text>
                  <TouchableOpacity onPress={() => router.push('/(tabs)/admin-approvals')}>
                    <Text style={styles.adminSectionLink}>View all →</Text>
                  </TouchableOpacity>
                </View>
                <View style={[styles.listCard, DC]}>
                  {pendingProfiles.map((p, i) => (
                    <View key={p.id} style={[styles.appRow, i > 0 && styles.rowBorder]}>
                      <View style={styles.appAvatar}>
                        <Text style={styles.appAvatarText}>{p.name[0]}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.appName}>{p.name}</Text>
                        <Text style={styles.appSub}>{p.business} · {p.role}</Text>
                      </View>
                      <View style={styles.appBtns}>
                        <TouchableOpacity style={styles.declineBtn} onPress={() => handleDecline(p.id)}>
                          <Text style={styles.declineBtnText}>Decline</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.approveBtn} onPress={() => handleApprove(p.id)}>
                          <Text style={styles.approveBtnText}>Approve</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            )}

            <View style={styles.adminSectionHeader}>
              <Text style={styles.adminSectionTitle}>Recent Activity</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/admin-logs')}>
                <Text style={styles.adminSectionLink}>View all →</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.listCard, DC]}>
              {recentLogs.length === 0 && <Text style={styles.emptySmall}>No activity yet.</Text>}
              {recentLogs.map((log, i) => (
                <View key={log.id} style={[styles.logRow, i > 0 && styles.rowBorder]}>
                  <View style={[styles.logIcon, { backgroundColor: `${COLORS.LIME}15` }]}>
                    {log.level === 'warn' ? <Icons.bell color={COLORS.LIME} size={13} /> : <Icons.info color={COLORS.LIME} size={13} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logAction}>{log.action}</Text>
                    <Text style={styles.logDetail} numberOfLines={1}>{log.detail}</Text>
                    <Text style={styles.logMeta}>{log.user_email} · {new Date(log.ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</Text>
                  </View>
                </View>
              ))}
            </View>

            <Text style={styles.adminSectionTitle}>Quick Access</Text>
            <View style={styles.quickGrid}>
              {([
                { icon: <Icons.users color={COLORS.LIME} />,             label: 'Manage Users', color: COLORS.LIME, route: '/(tabs)/admin-users',      count: totalUsers },
                { icon: <Icons.chkcirc color={COLORS.LIME} size={18} />, label: 'Approvals', color: COLORS.LIME, route: '/(tabs)/admin-approvals',  count: pendingProfiles.length },
                { icon: <Icons.clip color={COLORS.LIME} />,              label: 'All Jobs',  color: COLORS.LIME, route: '/(tabs)/admin-jobs',       count: jobs.length },
                { icon: <Icons.chart color={COLORS.LIME} />,             label: 'Analytics', color: COLORS.LIME, route: '/(tabs)/admin-analytics',  count: null },
                { icon: <Icons.percent color={COLORS.LIME} />,           label: 'Commission',color: COLORS.LIME, route: '/(tabs)/admin-commission', count: null },
                { icon: <Icons.card color={COLORS.LIME} />,              label: 'Pricing',   color: COLORS.LIME, route: '/(tabs)/admin-pricing',    count: null },
                { icon: <Icons.clock color={COLORS.LIME} />,             label: 'Bookings',  color: COLORS.LIME, route: '/(tabs)/admin-bookings',   count: null },
              ] as { icon: React.ReactNode; label: string; color: string; route: string; count: number | null }[]).map(item => (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => router.push({ pathname: item.route as any, params: { from: 'index' } })}
                  activeOpacity={0.7}
                  style={styles.quickCardWrap}
                >
                  <View style={[styles.quickCard, DC]}>
                    {item.count != null && (
                      <View style={[styles.quickBadge, { backgroundColor: item.color }]}>
                        <Text style={styles.quickBadgeText}>{item.count}</Text>
                      </View>
                    )}
                    <View style={[styles.quickIcon, { backgroundColor: `${item.color}22` }]}>{item.icon}</View>
                    <Text style={styles.quickLabel}>{item.label}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Messages */}
        <View style={[styles.messagesCard, DC]}>
          <View style={styles.messagesHeader}>
            <View style={styles.messagesHeaderLeft}>
              <Icons.msg color={COLORS.LIME} />
              <Text style={styles.messagesTitle}>Messages</Text>
              {unread > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadBadgeText}>{unread}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity onPress={() => router.push('/(tabs)/messages')}>
              <Text style={styles.viewAllLink}>View all <Icons.chevr color={COLORS.LIME} size={10} /></Text>
            </TouchableOpacity>
          </View>
          {messages.length === 0 && (
            <Text style={styles.emptySmall}>No messages yet.</Text>
          )}
          {messages.slice(0, 2).map((msg, i) => {
            const isTicket = msg.type === 'ticket_reply';
            const isBroadcast = msg.user_id === null;
            return (
              <TouchableOpacity key={msg.id} activeOpacity={0.7} onPress={() => router.push('/(tabs)/messages')} style={[styles.msgRow, i > 0 && styles.msgRowBorder]}>
                <View style={[styles.msgDot, msg.read && styles.msgDotRead]} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.msgSubject}>{msg.subject}</Text>
                    {isTicket && <View style={styles.ticketPill}><Text style={styles.ticketPillText}>Ticket Reply</Text></View>}
                    {isBroadcast && <View style={styles.broadcastPill}><Text style={styles.broadcastPillText}>Broadcast</Text></View>}
                  </View>
                  <Text style={styles.msgFrom}>{msg.from_name} · {new Date(msg.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</Text>
                </View>
                <Icons.chevr color={`${COLORS.WHITE}44`} size={12} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Stats — hidden for pending */}
        {!isPending && (
          <View style={styles.statsCol}>
            {!isAdmin && <DarkStat icon={<Icons.clip color={COLORS.LIME} />} label="Total Jobs" value={jobs.length} accent={COLORS.LIME} style={{ flex: 0 }} />}
            <DarkStat icon={<Icons.clock color={COLORS.LIME} />} label="Active Jobs" value={active} accent={COLORS.LIME} style={{ flex: 0 }} />
            {!isAdmin && <DarkStat icon={<Icons.dollar color={COLORS.LIME} />} label="Pending" value={`£${potential.toLocaleString()}`} accent={COLORS.LIME} style={{ flex: 0 }} />}
          </View>
        )}

        {/* Recent Jobs */}
        {!isPending && (
          <View style={[styles.jobsCard, DC]}>
            <SectionHeader
              title="Recent Jobs"
              action={
                <Button size="sm" variant="ghost" onPress={() => router.push('/(tabs)/jobs')}>
                  View all <Icons.chevr color={COLORS.WHITE} size={10} />
                </Button>
              }
            />
            {jobs.length === 0 && (
              <Text style={styles.emptySmall}>No jobs yet. Register your first property above.</Text>
            )}
            {jobs.slice(0, 5).map((job, index) => {
              const stage = STAGES.find(s => s.key === job.status);
              return (
                <TouchableOpacity
                  key={job.id}
                  activeOpacity={0.7}
                  onPress={() => router.push(`/(tabs)/jobs/${job.id}` as any)}
                  style={[styles.jobRow, index < 4 && styles.jobRowBorder]}
                >
                  <View style={styles.jobAvatar}>
                    <Text style={styles.jobAvatarText}>{job.client_name[0]}</Text>
                  </View>
                  <View style={styles.jobInfo}>
                    <Text style={styles.jobClient}>{job.client_name}</Text>
                    <Text style={styles.jobAddress}>{job.address}</Text>
                    {isAdmin && job.profiles?.name && (
                      <Text style={[styles.jobAddress, { marginTop: 1 }]}>{job.profiles.name}</Text>
                    )}
                  </View>
                  {stage && <Badge label={stage.label} color={stage.color} bg={stage.bg} />}
                  <Text style={styles.jobCommission}>£{job.commission}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Quick Actions */}
        {!isPending && (
          <View style={styles.quickActions}>
            {[
              { icon: <Icons.zap color={COLORS.LIME} />, label: 'Register Property', desc: 'Earn commission', href: '/(tabs)/epc' as const, color: COLORS.LIME },
              { icon: <Icons.clip color={COLORS.LIME} />, label: 'My Jobs', desc: 'Track your jobs', href: '/(tabs)/jobs' as const, color: COLORS.LIME },
            ].map(action => (
              <TouchableOpacity key={action.label} onPress={() => router.push(action.href)} activeOpacity={0.7}>
                <View style={[styles.quickActionCard, DC]}>
                  <View style={[styles.quickActionIcon, { backgroundColor: `${action.color}22` }]}>
                    {action.icon}
                  </View>
                  <View>
                    <Text style={styles.quickActionLabel}>{action.label}</Text>
                    <Text style={styles.quickActionDesc}>{action.desc}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Support ticket */}
        {!isAdmin && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/support-tickets')} activeOpacity={0.75}>
            <View style={[styles.ticketCard, DC]}>
              <View style={styles.ticketCardIcon}>
                <Icons.file color={COLORS.LIME} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.ticketCardTitle}>Raise and View Support Tickets</Text>
                <Text style={styles.ticketCardSub}>Report an issue or ask for help</Text>
              </View>
              <Icons.chevr color={`${COLORS.WHITE}44`} size={14} />
            </View>
          </TouchableOpacity>
        )}

        <View style={styles.topBar}>
          <Text style={styles.helplineLabel}>Helpline</Text>
          <Text style={styles.helplineNumber}>0161 504 0204</Text>
        </View>

      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 14 },
  statsRow: { flexDirection: 'row', gap: 12 },
  statsCol: { flexDirection: 'column', gap: 12 },

  // Bell
  bellBtn: { marginRight: 16, position: 'relative', padding: 4 },
  bellBadge: { position: 'absolute', top: 0, right: 0, backgroundColor: '#ef4444', width: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  bellBadgeText: { color: COLORS.WHITE, fontSize: 9, fontWeight: '800' },

  // Dark stat card
  dStatCard: { flex: 1, borderRadius: 14, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center', borderWidth: 1 },
  dStatIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  dStatValue: { fontSize: 20, fontWeight: '800', lineHeight: 23 },
  dStatLabel: { fontSize: 11, color: `${COLORS.WHITE}66`, marginTop: 2 },

  // Earnings calculator
  calcBox: { borderRadius: 14, padding: 18, borderWidth: 1, gap: 12 },
  calcTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  calcSub: { fontSize: 12, color: `${COLORS.WHITE}88`, marginTop: -6 },
  calcRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 },
  calcBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: `${COLORS.LIME}22`, borderWidth: 1, borderColor: `${COLORS.LIME}44`, justifyContent: 'center', alignItems: 'center' },
  calcBtnText: { color: COLORS.LIME, fontSize: 24, fontWeight: '700', lineHeight: 28 },
  calcNumBox: { alignItems: 'center' },
  calcNum: { fontSize: 36, fontWeight: '900', color: COLORS.LIME },
  calcNumLabel: { fontSize: 11, color: `${COLORS.WHITE}66`, marginTop: -2 },
  calcResult: { backgroundColor: `${COLORS.LIME}12`, borderRadius: 10, padding: 14, alignItems: 'center' },
  calcResultLabel: { fontSize: 12, color: `${COLORS.WHITE}88` },
  calcResultValue: { fontSize: 28, fontWeight: '900', color: COLORS.LIME, marginVertical: 2 },
  calcResultSub: { fontSize: 11, color: `${COLORS.WHITE}55` },

  // Pending checklist
  checklistBox: { borderRadius: 14, padding: 16, borderWidth: 1, gap: 12 },
  checklistTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE, marginBottom: 4 },
  checklistRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkCircle: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: `${COLORS.WHITE}33`, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  checkCircleDone: { backgroundColor: COLORS.LIME, borderColor: COLORS.LIME },
  checkText: { flex: 1, fontSize: 13, color: `${COLORS.WHITE}cc`, lineHeight: 18 },

  // WhatsApp referral
  waBox: { borderRadius: 14, padding: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  waEmoji: { fontSize: 28 },
  waTitle: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, lineHeight: 18 },
  waSub: { fontSize: 11, color: `${COLORS.WHITE}77`, marginTop: 2 },
  waBtn: { backgroundColor: '#25D366', borderRadius: 8, paddingVertical: 7, paddingHorizontal: 12 },
  waBtnText: { color: COLORS.WHITE, fontSize: 12, fontWeight: '700' },

  // First property prompt
  firstPropBox: { borderRadius: 14, padding: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  firstPropEmoji: { fontSize: 32 },
  firstPropTitle: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, lineHeight: 18 },
  firstPropSub: { fontSize: 11, color: `${COLORS.WHITE}77`, marginTop: 2 },

  // Admin section
  adminSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -4 },
  adminSectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  adminSectionLink: { fontSize: 12, color: COLORS.LIME, fontWeight: '700' },
  listCard: { borderRadius: 14, overflow: 'hidden', borderWidth: 1 },
  rowBorder: { borderTopWidth: 1, borderTopColor: `${COLORS.WHITE}10` },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  appAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.NAVY, alignItems: 'center', justifyContent: 'center' },
  appAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 14 },
  appName: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  appSub: { fontSize: 11, color: `${COLORS.WHITE}66`, marginTop: 1 },
  appBtns: { flexDirection: 'row', gap: 6 },
  declineBtn: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 7, backgroundColor: '#3a1010' },
  declineBtnText: { fontSize: 11, fontWeight: '700', color: '#ef4444' },
  approveBtn: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 7, backgroundColor: '#0f2010' },
  approveBtnText: { fontSize: 11, fontWeight: '700', color: '#4ade80' },
  logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
  logIcon: { width: 30, height: 30, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 1 },
  logAction: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  logDetail: { fontSize: 12, color: `${COLORS.WHITE}88`, marginTop: 2 },
  logMeta: { fontSize: 10, color: `${COLORS.WHITE}44`, marginTop: 3 },
  emptySmall: { textAlign: 'center', color: `${COLORS.WHITE}55`, fontSize: 12, padding: 16 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCardWrap: { width: '31%' },
  quickCard: { padding: 14, alignItems: 'center', gap: 8, minHeight: 104, justifyContent: 'center', borderRadius: 14, borderWidth: 1 },
  quickIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  quickLabel: { fontSize: 11, fontWeight: '700', color: COLORS.WHITE, textAlign: 'center', lineHeight: 14 },
  quickBadge: { position: 'absolute', top: 7, right: 7, paddingVertical: 2, paddingHorizontal: 5, borderRadius: 8 },
  quickBadgeText: { color: COLORS.NAVY, fontSize: 10, fontWeight: '700' },

  // Welcome banner
  welcomeBanner: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 22, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  welcomeGreeting: { color: `${COLORS.WHITE}77`, fontSize: 13, marginBottom: 3 },
  welcomeName: { color: COLORS.WHITE, fontSize: 22, fontWeight: '800' },
  welcomeBusiness: { color: `${COLORS.WHITE}55`, fontSize: 12, marginTop: 3 },
  commissionBadge: { alignItems: 'flex-end', backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: `${COLORS.LIME}30` },
  commissionLabel: { color: COLORS.LIME, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 2 },
  commissionValue: { color: COLORS.LIME, fontSize: 22, fontWeight: '900' },
  commissionPotential: { color: `${COLORS.LIME}77`, fontSize: 10, fontWeight: '600', marginTop: 2 },

  // Pending banner
  pendingBanner: { backgroundColor: '#2d1e08', borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderColor: '#5a3a0a' },
  pendingBannerIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#3d2808', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  pendingBannerTitle: { fontSize: 13, fontWeight: '800', color: '#fbbf24', marginBottom: 3 },
  pendingBannerSub: { fontSize: 12, color: '#d97706', lineHeight: 17 },
  pendingLockBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: `${COLORS.GRAY400}15`, borderRadius: 12, paddingVertical: 14, borderWidth: 1, borderColor: `${COLORS.GRAY400}22` },
  pendingLockBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.GRAY400 },

  registerCard: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 18, gap: 14, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  registerCardDisabled: { borderColor: `${COLORS.GRAY400}22`, opacity: 0.7 },
  registerCardContent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  registerCardTitle: { color: COLORS.WHITE, fontSize: 18, fontWeight: '800' },
  registerCardTitleDisabled: { color: `${COLORS.WHITE}55` },
  registerCardSub: { color: `${COLORS.WHITE}66`, fontSize: 12, marginTop: 2 },

  // Messages
  messagesCard: { padding: 18, borderRadius: 14, borderWidth: 1 },
  messagesHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  messagesHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  messagesTitle: { fontSize: 16, fontWeight: '800', color: COLORS.WHITE },
  unreadBadge: { backgroundColor: '#ef4444', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  unreadBadgeText: { color: COLORS.WHITE, fontSize: 10, fontWeight: '700' },
  viewAllLink: { fontSize: 12, color: COLORS.LIME, fontWeight: '700' },
  msgRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  msgRowBorder: { borderTopWidth: 1, borderTopColor: `${COLORS.WHITE}10` },
  msgDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#3b82f6', marginTop: 4 },
  msgDotRead: { backgroundColor: `${COLORS.WHITE}22` },
  msgSubject: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  msgFrom: { fontSize: 11, color: `${COLORS.WHITE}55`, marginTop: 1 },

  // Jobs
  jobsCard: { padding: 20, borderRadius: 14, borderWidth: 1 },
  jobRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  jobRowBorder: { borderBottomWidth: 1, borderBottomColor: `${COLORS.WHITE}10` },
  jobAvatar: { width: 38, height: 38, borderRadius: 9, backgroundColor: `${COLORS.LIME}20`, justifyContent: 'center', alignItems: 'center' },
  jobAvatarText: { color: COLORS.LIME, fontWeight: '800', fontSize: 14 },
  jobInfo: { flex: 1 },
  jobClient: { fontWeight: '700', color: COLORS.WHITE, fontSize: 13 },
  jobAddress: { color: `${COLORS.WHITE}55`, fontSize: 11, marginTop: 1 },
  jobCommission: { fontWeight: '800', color: COLORS.LIME, fontSize: 15 },

  // Quick Actions
  quickActions: { gap: 12 },
  quickActionCard: { padding: 16, flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderRadius: 14, borderWidth: 1 },
  quickActionIcon: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  quickActionLabel: { fontWeight: '700', color: COLORS.WHITE, fontSize: 13 },
  quickActionDesc: { color: `${COLORS.WHITE}55`, fontSize: 11, marginTop: 2 },

  // Ticket card
  ticketCard: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1 },
  ticketCardIcon: { width: 36, height: 36, borderRadius: 9, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  ticketCardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.WHITE },
  ticketCardSub: { fontSize: 12, color: `${COLORS.WHITE}55`, marginTop: 1 },

  // Helpline
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 14, paddingHorizontal: 18, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  helplineLabel: { color: `${COLORS.WHITE}55`, fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  helplineNumber: { color: COLORS.LIME, fontSize: 14, fontWeight: '800' },

  // Pills
  broadcastPill: { backgroundColor: '#2d1e08', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  broadcastPillText: { fontSize: 10, fontWeight: '700', color: '#fbbf24' },
  ticketPill: { backgroundColor: '#ede9fe', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  ticketPillText: { fontSize: 10, fontWeight: '700', color: '#6366f1' },
});
