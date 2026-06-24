import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Alert,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Badge, Button } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

type DbTicket = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  ticket_ref: string | null;
  job_id: string | null;
  created_at: string;
};

type DbJob = {
  id: string;
  address: string;
  client_name: string;
};

type TabName = 'raise' | 'my_tickets';

// ─── Constants ────────────────────────────────────────────────────────────────

const BG = COLORS.NAVY;
const CARD = 'transparent';
const BORDER = `${COLORS.LIME}33`;
const MUTED = '#8ba3bc';
const DC = { backgroundColor: CARD, borderColor: BORDER } as const;

const TICKET_CATEGORIES = [
  'General Enquiry',
  'Commission Query',
  'Job Issue',
  'Technical Problem',
  'Account Issue',
  'Other',
];

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  open: { label: 'Open', color: '#d97706', bg: '#d9770618' },
  in_progress: { label: 'In Progress', color: '#0891b2', bg: '#0891b218' },
  resolved: { label: 'Resolved', color: COLORS.LIME, bg: `${COLORS.LIME}20` },
};

const CATEGORY_CONFIG: Record<string, { color: string; bg: string }> = {
  'General Enquiry': { color: '#818cf8', bg: '#818cf818' },
  'Commission Query': { color: COLORS.LIME, bg: `${COLORS.LIME}18` },
  'Job Issue': { color: '#f97316', bg: '#f9731618' },
  'Technical Problem': { color: '#0891b2', bg: '#0891b218' },
  'Account Issue': { color: '#a855f7', bg: '#a855f718' },
  'Other': { color: MUTED, bg: `${MUTED}18` },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SupportTicketsScreen() {
  const { session, profile } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabName>('raise');

  // Form state
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [showJobPicker, setShowJobPicker] = useState(false);

  // My tickets state
  const [tickets, setTickets] = useState<DbTicket[]>([]);
  const [jobs, setJobs] = useState<DbJob[]>([]);
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  // Success auto-dismiss
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─── Data fetching ──────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    if (!session?.user) return;
    const [ticketsRes, jobsRes] = await Promise.all([
      supabase
        .from('support_tickets')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('jobs')
        .select('id, address, client_name')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
    ]);
    if (ticketsRes.data) setTickets(ticketsRes.data as DbTicket[]);
    if (jobsRes.data) setJobs(jobsRes.data as DbJob[]);
    setLoading(false);
    setRefreshing(false);
  }, [session?.user?.id]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, [fetchData]);

  // ─── Submit ticket ──────────────────────────────────────────────────────

  const submitTicket = async () => {
    if (!title.trim() || !category || !description.trim() || !session?.user) return;
    setSubmitting(true);
    const { data, error } = await supabase
      .from('support_tickets')
      .insert({
        user_id: session.user.id,
        title: title.trim(),
        category,
        description: description.trim(),
        status: 'open',
        job_id: selectedJobId ?? null,
      })
      .select('*')
      .single();
    setSubmitting(false);

    if (error) {
      Alert.alert('Error', error.message);
      return;
    }

    const ref = data?.ticket_ref ?? null;
    setSuccessRef(ref);

    // Refresh tickets list in background
    fetchData();

    // Auto-dismiss after 3 seconds
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => {
      handleSuccessDone();
    }, 3000);
  };

  const handleSuccessDone = () => {
    if (successTimer.current) clearTimeout(successTimer.current);
    setSuccessRef(null);
    setTitle('');
    setCategory('');
    setDescription('');
    setSelectedJobId(null);
    setActiveTab('my_tickets');
  };

  // ─── Ticket list helpers ────────────────────────────────────────────────

  const selectedJob = jobs.find(j => j.id === selectedJobId);

  const formValid = title.trim().length > 0 && category.length > 0 && description.trim().length > 0;

  // ─── Render: Raise a Ticket tab ─────────────────────────────────────────

  const renderRaiseForm = () => {
    if (successRef !== null) {
      return (
        <View style={styles.successCard}>
          <View style={styles.successIcon}>
            <Icons.chkcirc color={COLORS.LIME} size={52} />
          </View>
          <Text style={styles.successTitle}>Ticket Raised!</Text>
          {successRef ? (
            <View style={styles.successRefBadge}>
              <Text style={styles.successRefText}>Ref: {successRef}</Text>
            </View>
          ) : null}
          <Text style={styles.successBody}>
            Our team will respond within 24 hours. You can track this ticket in the My Tickets tab.
          </Text>
          <Button onPress={handleSuccessDone} variant="primary" size="md">
            Done
          </Button>
        </View>
      );
    }

    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.formScroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Category */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Category <Text style={styles.required}>*</Text></Text>
            <View style={styles.categoryGrid}>
              {TICKET_CATEGORIES.map(cat => {
                const cfg = CATEGORY_CONFIG[cat] ?? { color: MUTED, bg: `${MUTED}18` };
                const isSelected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCategory(cat)}
                    activeOpacity={0.7}
                    style={[
                      styles.categoryChip,
                      isSelected && { backgroundColor: `${COLORS.LIME}20`, borderColor: COLORS.LIME },
                    ]}
                  >
                    <Text style={[styles.categoryChipText, isSelected && { color: COLORS.LIME }]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Title */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Title <Text style={styles.required}>*</Text></Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Brief summary of your issue"
              placeholderTextColor={MUTED}
              style={styles.textInput}
            />
          </View>

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Description <Text style={styles.required}>*</Text></Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your issue in detail..."
              placeholderTextColor={MUTED}
              style={[styles.textInput, styles.textArea]}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />
          </View>

          {/* Link to job (optional) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              Link to Job <Text style={styles.optional}>(optional)</Text>
            </Text>
            <TouchableOpacity
              onPress={() => setShowJobPicker(p => !p)}
              activeOpacity={0.7}
              style={styles.jobPickerBtn}
            >
              <Icons.clip color={selectedJob ? COLORS.LIME : MUTED} size={14} />
              <Text style={[styles.jobPickerBtnText, !selectedJob && { color: MUTED }]}>
                {selectedJob ? `${selectedJob.client_name} — ${selectedJob.address}` : 'Select a job (optional)'}
              </Text>
              <Icons.chevr color={MUTED} size={11} />
            </TouchableOpacity>

            {showJobPicker && (
              <View style={styles.jobDropdown}>
                <TouchableOpacity
                  onPress={() => { setSelectedJobId(null); setShowJobPicker(false); }}
                  style={[styles.jobDropdownItem, !selectedJobId && styles.jobDropdownItemActive]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.jobDropdownText, !selectedJobId && { color: COLORS.LIME }]}>
                    None
                  </Text>
                </TouchableOpacity>
                {jobs.map(job => (
                  <TouchableOpacity
                    key={job.id}
                    onPress={() => { setSelectedJobId(job.id); setShowJobPicker(false); }}
                    style={[
                      styles.jobDropdownItem,
                      selectedJobId === job.id && styles.jobDropdownItemActive,
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.jobDropdownText, selectedJobId === job.id && { color: COLORS.LIME }]}>
                      {job.client_name} — {job.address}
                    </Text>
                  </TouchableOpacity>
                ))}
                {jobs.length === 0 && (
                  <Text style={[styles.jobDropdownText, { padding: 12, color: MUTED }]}>
                    No jobs found.
                  </Text>
                )}
              </View>
            )}
          </View>

          <Button
            onPress={submitTicket}
            disabled={!formValid || submitting}
            full
            size="lg"
            style={{ marginTop: 8 }}
          >
            {submitting ? 'Raising Ticket…' : 'Raise Ticket'}
          </Button>

          <Text style={styles.formHint}>
            Our support team typically responds within 24 hours on business days.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };

  // ─── Render: My Tickets tab ──────────────────────────────────────────────

  const renderMyTickets = () => {
    if (loading) {
      return <Text style={styles.emptyText}>Loading tickets…</Text>;
    }

    if (tickets.length === 0) {
      return (
        <View style={styles.emptyState}>
          <Icons.file color={MUTED} size={38} />
          <Text style={styles.emptyTitle}>No tickets yet</Text>
          <Text style={styles.emptyBody}>
            Raise a ticket using the form above if you need help.
          </Text>
        </View>
      );
    }

    return tickets.map(ticket => {
      const isExpanded = expandedTicketId === ticket.id;
      const statusCfg = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.open;
      const catCfg = CATEGORY_CONFIG[ticket.category] ?? { color: MUTED, bg: `${MUTED}18` };

      return (
        <TouchableOpacity
          key={ticket.id}
          activeOpacity={0.75}
          onPress={() => setExpandedTicketId(isExpanded ? null : ticket.id)}
          style={[styles.ticketCard, DC]}
        >
          <View style={styles.ticketCardRow}>
            <View style={styles.ticketCardLeft}>
              {/* Ref + category row */}
              <View style={styles.ticketMetaRow}>
                {ticket.ticket_ref && (
                  <Text style={styles.ticketRef}>{ticket.ticket_ref}</Text>
                )}
                <View style={[styles.catBadge, { backgroundColor: catCfg.bg }]}>
                  <Text style={[styles.catBadgeText, { color: catCfg.color }]}>{ticket.category}</Text>
                </View>
              </View>

              {/* Title */}
              <Text style={styles.ticketTitle} numberOfLines={isExpanded ? undefined : 1}>
                {ticket.title}
              </Text>

              {/* Date + status */}
              <View style={styles.ticketFooterRow}>
                <Text style={styles.ticketDate}>{formatDate(ticket.created_at)}</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: statusCfg.color }]}>
                    {statusCfg.label}
                  </Text>
                </View>
              </View>
            </View>
            <Icons.chevr color={isExpanded ? COLORS.LIME : `${COLORS.WHITE}33`} size={12} />
          </View>

          {/* Expanded: full description */}
          {isExpanded && (
            <View style={styles.ticketExpanded}>
              <Text style={styles.ticketExpandedLabel}>Description</Text>
              <Text style={styles.ticketExpandedBody}>{ticket.description}</Text>

              <View style={styles.ticketStatusRow}>
                <View style={[styles.statusBadge, { backgroundColor: statusCfg.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: statusCfg.color }]}>
                    Status: {statusCfg.label}
                  </Text>
                </View>
                {ticket.status === 'open' && (
                  <Text style={styles.ticketStatusHint}>
                    Our team will review this shortly.
                  </Text>
                )}
                {ticket.status === 'in_progress' && (
                  <Text style={styles.ticketStatusHint}>
                    Our team is working on this.
                  </Text>
                )}
                {ticket.status === 'resolved' && (
                  <Text style={styles.ticketStatusHint}>
                    This ticket has been resolved.
                  </Text>
                )}
              </View>
            </View>
          )}
        </TouchableOpacity>
      );
    });
  };

  // ─── JSX ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backCircle} activeOpacity={0.7}>
          <Icons.arrowl color={COLORS.WHITE} size={15} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Support</Text>
          <Text style={styles.headerSub}>Get help from our team</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {([['raise', 'Raise a Ticket'], ['my_tickets', 'My Tickets']] as [TabName, string][]).map(([tab, label]) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            activeOpacity={0.7}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {label}
            </Text>
            {tab === 'my_tickets' && tickets.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{tickets.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {activeTab === 'raise' ? (
        renderRaiseForm()
      ) : (
        <ScrollView
          contentContainerStyle={styles.myTicketsList}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.LIME} />
          }
        >
          {renderMyTickets()}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  backCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center' },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.WHITE,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 13,
    color: MUTED,
    marginTop: 2,
  },

  // Tabs
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    marginBottom: 0,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: COLORS.LIME,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: MUTED,
  },
  tabTextActive: {
    color: COLORS.WHITE,
    fontWeight: '700',
  },
  tabBadge: {
    backgroundColor: `${COLORS.LIME}22`,
    borderRadius: 10,
    paddingVertical: 1,
    paddingHorizontal: 6,
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.LIME,
  },

  // Form
  formScroll: {
    padding: 16,
    gap: 20,
    paddingBottom: 40,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.WHITE,
  },
  required: {
    color: '#ef4444',
  },
  optional: {
    fontWeight: '400',
    color: MUTED,
    fontSize: 12,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryChip: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: MUTED,
  },
  textInput: {
    backgroundColor: CARD,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
    color: COLORS.WHITE,
    fontSize: 14,
  },
  textArea: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  jobPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CARD,
    borderWidth: 1.5,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 12,
  },
  jobPickerBtnText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.WHITE,
    fontWeight: '500',
  },
  jobDropdown: {
    backgroundColor: CARD,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    overflow: 'hidden',
    marginTop: 2,
  },
  jobDropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  jobDropdownItemActive: {
    backgroundColor: `${COLORS.LIME}14`,
  },
  jobDropdownText: {
    fontSize: 13,
    color: COLORS.WHITE,
    fontWeight: '500',
  },
  formHint: {
    fontSize: 12,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 17,
  },

  // Success
  successCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  successIcon: {
    marginBottom: 8,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.WHITE,
    textAlign: 'center',
  },
  successRefBadge: {
    backgroundColor: `${COLORS.LIME}20`,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}44`,
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  successRefText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.LIME,
    fontVariant: ['tabular-nums'],
  },
  successBody: {
    fontSize: 14,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 280,
  },

  // My Tickets list
  myTicketsList: {
    padding: 16,
    gap: 10,
    paddingBottom: 40,
  },
  ticketCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 0,
  },
  ticketCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ticketCardLeft: {
    flex: 1,
    gap: 6,
  },
  ticketMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  ticketRef: {
    fontSize: 11,
    fontWeight: '700',
    color: MUTED,
    fontVariant: ['tabular-nums'],
  },
  catBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  ticketTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.WHITE,
  },
  ticketFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  ticketDate: {
    fontSize: 12,
    color: MUTED,
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Expanded ticket
  ticketExpanded: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: BORDER,
    gap: 10,
  },
  ticketExpandedLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ticketExpandedBody: {
    fontSize: 14,
    color: COLORS.WHITE,
    lineHeight: 21,
  },
  ticketStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  ticketStatusHint: {
    fontSize: 12,
    color: MUTED,
    fontStyle: 'italic',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.WHITE,
  },
  emptyBody: {
    fontSize: 14,
    color: MUTED,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 260,
  },
  emptyText: {
    textAlign: 'center',
    color: MUTED,
    paddingVertical: 40,
    fontSize: 14,
  },
});
