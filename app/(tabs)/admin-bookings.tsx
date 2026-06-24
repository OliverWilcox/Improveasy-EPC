import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS } from '../../src/constants';
import { Card, Stat } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { CallIcon } from '../../src/components/svg/CallIcon';
import { supabase } from '../../src/services/supabase';

type AvailSettings = {
  start_time: string;
  end_time: string;
  call_duration_mins: number;
  gap_mins: number;
  days_of_week: number[];
  advance_days: number;
};

type BlockedDate = { id: string; date: string; reason: string | null };

type Booking = {
  id: string;
  booking_type: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  booking_date: string | null;
  booking_time: string | null;
  booking_day: string | null;
  slot_id: string | null;
  time_slots: { date: string; time: string; day: string } | null;
  created_at: string;
};

const BOOKING_TYPE_CONFIG = {
  energy: { label: 'Energy Call',  color: '#0891b2', bg: '#ecfeff', icon: <CallIcon size={18} color='#0891b2' /> },
  grant:  { label: 'Grant Call',   color: COLORS.LIME, bg: `${COLORS.LIME}20`, icon: <Text>🎁</Text> },
  survey: { label: 'Survey',       color: '#7c3aed', bg: '#faf5ff', icon: <Text>🔍</Text> },
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_SHORT  = ['S',   'M',   'T',   'W',   'T',   'F',   'S'];

function generateTimeSlots(start: string, end: string, duration: number, gap: number): string[] {
  const slots: string[] = [];
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const step = duration + gap;
  let cur = sh * 60 + sm;
  const endMins = eh * 60 + em;
  while (cur + duration <= endMins) {
    slots.push(`${String(Math.floor(cur / 60)).padStart(2, '0')}:${String(cur % 60).padStart(2, '0')}`);
    cur += step;
  }
  return slots;
}

function todayStr() { return new Date().toISOString().split('T')[0]; }

function fmtDate(d: string) {
  return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function getBookingDate(b: Booking) { return b.booking_date || b.time_slots?.date || null; }
function getBookingTime(b: Booking) { return b.booking_time || b.time_slots?.time || null; }

export default function AdminBookingsScreen() {
  const [settings, setSettings] = useState<AvailSettings>({
    start_time: '09:00', end_time: '17:00',
    call_duration_mins: 30, gap_mins: 60,
    days_of_week: [1,2,3,4,5], advance_days: 60,
  });
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedDate, setSelectedDate] = useState(todayStr());

  // Settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editSettings, setEditSettings] = useState<AvailSettings>(settings);
  const [saving, setSaving] = useState(false);

  // Block date modal
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');

  const DEFAULT_SETTINGS: AvailSettings = {
    start_time: '09:00', end_time: '17:00',
    call_duration_mins: 30, gap_mins: 60,
    days_of_week: [1,2,3,4,5], advance_days: 60,
  };

  const fetchAll = async () => {
    const [settRes, blockedRes, bookingsRes] = await Promise.all([
      supabase.from('availability_settings').select('*').eq('id', 1).single(),
      supabase.from('blocked_dates').select('*').order('date'),
      supabase.from('bookings').select('*, time_slots(date, time, day)').order('booking_date', { ascending: true }),
    ]);
    setSettings((settRes.data as AvailSettings) ?? DEFAULT_SETTINGS);
    if (blockedRes.data) setBlockedDates(blockedRes.data as BlockedDate[]);
    if (bookingsRes.data) setBookings(bookingsRes.data as Booking[]);
  };

  useFocusEffect(useCallback(() => { fetchAll(); }, []));

  const blockedSet = new Set(blockedDates.map(b => b.date));
  const today = todayStr();

  // Build calendar marked dates
  const markedDates: Record<string, any> = {};
  blockedDates.forEach(b => {
    markedDates[b.date] = { marked: true, dotColor: '#ef4444' };
  });
  bookings.forEach(b => {
    const d = getBookingDate(b);
    if (!d) return;
    if (!markedDates[d]) markedDates[d] = { dots: [] };
    if (!markedDates[d].dots) markedDates[d].dots = [];
    const cfg = BOOKING_TYPE_CONFIG[b.booking_type as keyof typeof BOOKING_TYPE_CONFIG];
    markedDates[d].dots.push({ key: b.id, color: cfg?.color ?? '#6366f1' });
  });
  markedDates[selectedDate] = {
    ...(markedDates[selectedDate] || {}),
    selected: true,
    selectedColor: COLORS.NAVY,
  };

  // Selected date info
  const isBlocked = blockedSet.has(selectedDate);
  const selectedDayOfWeek = new Date(selectedDate + 'T12:00:00').getDay();
  const isWorkingDay = settings.days_of_week.includes(selectedDayOfWeek);
  const generatedSlots = isWorkingDay && !isBlocked
    ? generateTimeSlots(settings.start_time, settings.end_time, settings.call_duration_mins, settings.gap_mins)
    : [];
  const bookingsForDate = bookings.filter(b => getBookingDate(b) === selectedDate);
  const bookedTimes = new Set(bookingsForDate.map(b => getBookingTime(b)).filter(Boolean));

  // Stats
  const upcomingBookings = bookings
    .filter(b => { const d = getBookingDate(b); return d && d >= today; })
    .sort((a, b) => {
      const da = (getBookingDate(a) ?? '') + (getBookingTime(a) ?? '');
      const db = (getBookingDate(b) ?? '') + (getBookingTime(b) ?? '');
      return da.localeCompare(db);
    });
  const todayBookings = bookings.filter(b => getBookingDate(b) === today);

  const blockDate = async () => {
    await supabase.from('blocked_dates').insert({ date: selectedDate, reason: blockReason || null });
    setBlockModalOpen(false);
    setBlockReason('');
    fetchAll();
  };

  const unblockDate = async () => {
    const record = blockedDates.find(b => b.date === selectedDate);
    if (!record) return;
    Alert.alert('Unblock Date', `Unblock ${fmtDate(selectedDate)}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unblock', onPress: async () => {
        await supabase.from('blocked_dates').delete().eq('id', record.id);
        fetchAll();
      }},
    ]);
  };

  const saveSettings = async () => {
    setSaving(true);
    await supabase.from('availability_settings').upsert({ id: 1, ...editSettings, updated_at: new Date().toISOString() });
    setSettings(editSettings);
    setSaving(false);
    setSettingsOpen(false);
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Stats */}
        <View style={styles.statsRow}>
          <Stat icon={<Icons.clock color={COLORS.LIME} />} label="Today" value={todayBookings.length} accent={COLORS.LIME} style={{ flex: 1 }} />
          <Stat icon={<Icons.clip color={COLORS.LIME} />} label="Upcoming" value={upcomingBookings.length} accent={COLORS.LIME} style={{ flex: 1 }} />
        </View>

        {/* Settings summary */}
        <TouchableOpacity onPress={() => { setEditSettings(settings); setSettingsOpen(true); }} activeOpacity={0.8}>
          <Card style={styles.settingsCard}>
            <View style={styles.settingsRow}>
              <View style={[styles.settingsIcon, { backgroundColor: `${COLORS.NAVY}12` }]}>
                <Icons.settings color={COLORS.LIME} size={16} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsTitle}>Availability Settings</Text>
                <Text style={styles.settingsSub}>
                  {settings.days_of_week.map(d => DAY_LABELS[d]).join(', ')} · {settings.start_time}–{settings.end_time} · {settings.call_duration_mins}min calls · {settings.gap_mins}min gap
                </Text>
              </View>
              <Icons.chevr color={`${COLORS.WHITE}44`} size={13} />
            </View>
          </Card>
        </TouchableOpacity>

        {/* Calendar */}
        <Card style={styles.calCard}>
          <Calendar
            current={selectedDate}
            minDate={today}
            onDayPress={(day: any) => setSelectedDate(day.dateString)}
            markingType="multi-dot"
            markedDates={markedDates}
            renderArrow={(direction: 'left' | 'right') => (
              <Text style={styles.calArrow}>{direction === 'left' ? '‹' : '›'}</Text>
            )}
            theme={{
              backgroundColor: COLORS.WHITE,
              calendarBackground: COLORS.WHITE,
              todayTextColor: COLORS.NAVY,
              selectedDayBackgroundColor: COLORS.NAVY,
              selectedDayTextColor: COLORS.WHITE,
              arrowColor: COLORS.NAVY,
              monthTextColor: COLORS.WHITE,
              textMonthFontWeight: '800',
              textDayFontWeight: '600',
              textDayHeaderFontWeight: '700',
            }}
          />
          <View style={styles.calLegend}>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#ef4444' }]} /><Text style={styles.legendText}>Blocked</Text></View>
            <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: '#0891b2' }]} /><Text style={styles.legendText}>Bookings</Text></View>
          </View>
        </Card>

        {/* Selected date panel */}
        <View style={styles.dateHeader}>
          <Text style={styles.dateHeaderText}>{fmtDate(selectedDate)}</Text>
        </View>

        {isBlocked ? (
          <Card style={styles.blockedCard}>
            <View style={styles.blockedRow}>
              <Text style={styles.blockedEmoji}>🚫</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.blockedTitle}>Date Blocked</Text>
                {blockedDates.find(b => b.date === selectedDate)?.reason
                  ? <Text style={styles.blockedReason}>{blockedDates.find(b => b.date === selectedDate)!.reason}</Text>
                  : null}
              </View>
              <TouchableOpacity onPress={unblockDate} style={styles.unblockBtn} activeOpacity={0.8}>
                <Text style={styles.unblockBtnText}>Unblock</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ) : !isWorkingDay ? (
          <Card style={styles.nonWorkingCard}>
            <Text style={styles.nonWorkingText}>Weekend / non-working day</Text>
            <TouchableOpacity onPress={() => setBlockModalOpen(true)} style={styles.blockBtn} activeOpacity={0.8}>
              <Icons.x color="#ef4444" size={13} />
              <Text style={styles.blockBtnText}>Block this date</Text>
            </TouchableOpacity>
          </Card>
        ) : (
          <>
            <View style={styles.slotsHeader}>
              <Text style={styles.slotsTitle}>{generatedSlots.length} slots · {bookingsForDate.length} booked</Text>
              <TouchableOpacity onPress={() => setBlockModalOpen(true)} style={styles.blockBtn} activeOpacity={0.8}>
                <Icons.x color="#ef4444" size={13} />
                <Text style={styles.blockBtnText}>Block date</Text>
              </TouchableOpacity>
            </View>

            {generatedSlots.map(time => {
              const booking = bookingsForDate.find(b => getBookingTime(b) === time);
              const cfg = booking ? BOOKING_TYPE_CONFIG[booking.booking_type as keyof typeof BOOKING_TYPE_CONFIG] : null;
              return (
                <Card key={time} style={[styles.slotCard, !!booking && { borderLeftWidth: 3, borderLeftColor: cfg?.color ?? COLORS.NAVY }]}>
                  <View style={styles.slotRow}>
                    <Text style={styles.slotTime}>{time}</Text>
                    {booking && cfg ? (
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={[styles.slotTypeBadge, { backgroundColor: cfg.bg, flexDirection: 'row', alignItems: 'center', gap: 5 }]}>
                          {cfg.icon}
                          <Text style={[styles.slotTypeText, { color: cfg.color }]}>{cfg.label}</Text>
                        </View>
                        <Text style={styles.slotClient}>{booking.client_name}</Text>
                        <Text style={styles.slotContact}>{booking.client_email}</Text>
                        {booking.client_phone ? <Text style={styles.slotContact}>{booking.client_phone}</Text> : null}
                      </View>
                    ) : (
                      <View style={styles.slotAvailWrap}>
                        <View style={styles.slotAvailDot} />
                        <Text style={styles.slotAvailText}>Available</Text>
                      </View>
                    )}
                  </View>
                </Card>
              );
            })}
          </>
        )}

        {/* Upcoming bookings */}
        {upcomingBookings.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>All Upcoming Bookings</Text>
            {upcomingBookings.map(b => {
              const cfg = BOOKING_TYPE_CONFIG[b.booking_type as keyof typeof BOOKING_TYPE_CONFIG];
              if (!cfg) return null;
              return (
                <Card key={b.id} style={styles.upcomingCard}>
                  <View style={styles.upcomingRow}>
                    <View style={[styles.upcomingEmoji, { backgroundColor: cfg.bg }]}>
                      {cfg.icon}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.upcomingName}>{b.client_name}</Text>
                      <Text style={styles.upcomingMeta}>
                        {cfg.label} · {getBookingDate(b) ? fmtDate(getBookingDate(b)!) : '—'} at {getBookingTime(b) ?? '—'}
                      </Text>
                      <Text style={styles.upcomingContact}>{b.client_email}</Text>
                    </View>
                  </View>
                </Card>
              );
            })}
          </>
        )}

      </ScrollView>

      {/* Settings Modal */}
      <Modal visible={settingsOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Availability Settings</Text>
            <TouchableOpacity onPress={() => setSettingsOpen(false)}>
              <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>

            <Text style={styles.modalLabel}>Working Hours</Text>
            <View style={styles.modalRow}>
              <View style={styles.modalField}>
                <Text style={styles.modalFieldLabel}>Start</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editSettings.start_time}
                  onChangeText={v => setEditSettings(p => ({ ...p, start_time: v }))}
                  placeholder="09:00"
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <Text style={styles.modalSep}>to</Text>
              <View style={styles.modalField}>
                <Text style={styles.modalFieldLabel}>End</Text>
                <TextInput
                  style={styles.modalInput}
                  value={editSettings.end_time}
                  onChangeText={v => setEditSettings(p => ({ ...p, end_time: v }))}
                  placeholder="17:00"
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            </View>

            <Text style={styles.modalLabel}>Call Timing</Text>
            <View style={styles.modalRow}>
              <View style={styles.modalField}>
                <Text style={styles.modalFieldLabel}>Call Duration (mins)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={String(editSettings.call_duration_mins)}
                  onChangeText={v => setEditSettings(p => ({ ...p, call_duration_mins: parseInt(v) || 30 }))}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.modalField}>
                <Text style={styles.modalFieldLabel}>Gap Between (mins)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={String(editSettings.gap_mins)}
                  onChangeText={v => setEditSettings(p => ({ ...p, gap_mins: parseInt(v) || 60 }))}
                  keyboardType="numeric"
                />
              </View>
            </View>

            {(() => {
              const step = editSettings.call_duration_mins + editSettings.gap_mins;
              const slots = generateTimeSlots(editSettings.start_time, editSettings.end_time, editSettings.call_duration_mins, editSettings.gap_mins);
              return (
                <View style={styles.slotPreview}>
                  <Text style={styles.slotPreviewText}>
                    {slots.length} slots per day: {slots.join(', ')}
                  </Text>
                </View>
              );
            })()}

            <Text style={styles.modalLabel}>Working Days</Text>
            <View style={styles.dayRow}>
              {DAY_SHORT.map((d, i) => {
                const active = editSettings.days_of_week.includes(i);
                return (
                  <TouchableOpacity
                    key={i}
                    onPress={() => setEditSettings(p => ({
                      ...p,
                      days_of_week: active
                        ? p.days_of_week.filter(x => x !== i)
                        : [...p.days_of_week, i].sort(),
                    }))}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>{DAY_LABELS[i].slice(0, 2)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Advance Booking Window</Text>
            <View style={styles.modalRow}>
              <View style={styles.modalField}>
                <Text style={styles.modalFieldLabel}>Show next N days</Text>
                <TextInput
                  style={styles.modalInput}
                  value={String(editSettings.advance_days)}
                  onChangeText={v => setEditSettings(p => ({ ...p, advance_days: parseInt(v) || 60 }))}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={saveSettings}
              disabled={saving}
              style={[styles.saveBtn, saving && { opacity: 0.5 }]}
              activeOpacity={0.85}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save Settings'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Block Date Modal */}
      <Modal visible={blockModalOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setBlockModalOpen(false)}>
          <View style={styles.blockSheet}>
            <Text style={styles.blockSheetTitle}>Block {fmtDate(selectedDate)}</Text>
            <Text style={styles.blockSheetSub}>No bookings will be available on this date.</Text>
            <TextInput
              style={styles.blockReasonInput}
              placeholder="Reason (optional)"
              value={blockReason}
              onChangeText={setBlockReason}
            />
            <View style={styles.blockSheetActions}>
              <TouchableOpacity onPress={() => setBlockModalOpen(false)} style={styles.blockCancelBtn}>
                <Text style={styles.blockCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={blockDate} style={styles.blockConfirmBtn}>
                <Text style={styles.blockConfirmText}>Block Date</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },

  statsRow: { flexDirection: 'row', gap: 12 },

  settingsCard: { padding: 14 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsIcon: { width: 36, height: 36, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  settingsTitle: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  settingsSub: { fontSize: 11, color: '#8ba3bc', marginTop: 2, lineHeight: 16 },

  calCard: { overflow: 'hidden', padding: 0 },
  calArrow: { fontSize: 22, color: COLORS.LIME, paddingHorizontal: 6 },
  calLegend: { flexDirection: 'row', gap: 16, padding: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11, color: '#8ba3bc', fontWeight: '600' },

  dateHeader: { marginTop: 4 },
  dateHeaderText: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },

  blockedCard: { padding: 14 },
  blockedRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  blockedEmoji: { fontSize: 24 },
  blockedTitle: { fontSize: 14, fontWeight: '800', color: '#ef4444' },
  blockedReason: { fontSize: 12, color: '#8ba3bc', marginTop: 2 },
  unblockBtn: { paddingVertical: 7, paddingHorizontal: 14, backgroundColor: `${COLORS.LIME}15`, borderRadius: 8, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  unblockBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },

  nonWorkingCard: { padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nonWorkingText: { fontSize: 13, color: '#5a7a9a', fontStyle: 'italic' },

  slotsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  slotsTitle: { fontSize: 13, fontWeight: '700', color: '#8ba3bc' },
  blockBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: 'rgba(239,68,68,0.15)', borderRadius: 8 },
  blockBtnText: { fontSize: 12, fontWeight: '700', color: '#ef4444' },

  slotCard: { padding: 14 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  slotTime: { fontSize: 20, fontWeight: '900', color: COLORS.WHITE, width: 52 },
  slotTypeBadge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  slotTypeText: { fontSize: 11, fontWeight: '800' },
  slotClient: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  slotContact: { fontSize: 11, color: '#5a7a9a' },
  slotAvailWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  slotAvailDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.LIME },
  slotAvailText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },

  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, marginTop: 8 },
  upcomingCard: { padding: 14 },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  upcomingEmoji: { width: 40, height: 40, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  upcomingEmojiText: { fontSize: 18 },
  upcomingName: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  upcomingMeta: { fontSize: 12, color: '#8ba3bc', marginTop: 2 },
  upcomingContact: { fontSize: 11, color: '#5a7a9a', marginTop: 1 },

  // Settings modal
  modalContainer: { flex: 1, backgroundColor: COLORS.NAVY },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  modalBody: { padding: 20, gap: 10, paddingBottom: 48 },
  modalLabel: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE, marginTop: 8 },
  modalRow: { flexDirection: 'row', gap: 12 },
  modalField: { flex: 1, gap: 4 },
  modalFieldLabel: { fontSize: 11, color: '#5a7a9a', fontWeight: '600' },
  modalInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 9, padding: 12, fontSize: 15, fontWeight: '700', color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)' },
  modalSep: { fontSize: 13, color: '#5a7a9a', alignSelf: 'flex-end', paddingBottom: 12 },
  slotPreview: { backgroundColor: `${COLORS.LIME}10`, borderRadius: 9, padding: 12 },
  slotPreviewText: { fontSize: 12, color: COLORS.LIME, fontWeight: '600', lineHeight: 18 },
  dayRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  dayChip: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', backgroundColor: 'rgba(255,255,255,0.07)', justifyContent: 'center', alignItems: 'center' },
  dayChipActive: { backgroundColor: `${COLORS.LIME}22`, borderColor: COLORS.LIME },
  dayChipText: { fontSize: 12, fontWeight: '800', color: `${COLORS.WHITE}66` },
  dayChipTextActive: { color: COLORS.LIME },
  saveBtn: { backgroundColor: COLORS.LIME, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  saveBtnText: { color: COLORS.NAVY, fontSize: 15, fontWeight: '800' },

  // Block date modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  blockSheet: { backgroundColor: COLORS.NAVY, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, gap: 12, borderTopWidth: 1, borderColor: `${COLORS.LIME}33` },
  blockSheetTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  blockSheetSub: { fontSize: 13, color: '#8ba3bc', lineHeight: 20 },
  blockReasonInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 9, padding: 12, fontSize: 14, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)' },
  blockSheetActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  blockCancelBtn: { flex: 1, padding: 14, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 10 },
  blockCancelText: { fontSize: 14, fontWeight: '700', color: '#8ba3bc' },
  blockConfirmBtn: { flex: 1, padding: 14, alignItems: 'center', backgroundColor: '#ef4444', borderRadius: 10 },
  blockConfirmText: { fontSize: 14, fontWeight: '700', color: COLORS.WHITE },
});
