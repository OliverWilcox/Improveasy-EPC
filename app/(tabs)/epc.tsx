import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
  Platform, Modal, TextInput, TouchableOpacity, Alert, ActivityIndicator,
  Animated, Easing, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Calendar } from 'react-native-calendars';
import { COLORS, MEASURES, getEPCRating } from '../../src/constants';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';
import { Card, Button, Input, Badge, EPCArrow, SectionHeader } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { CallIcon } from '../../src/components/svg/CallIcon';
import { searchEPCByPostcode, fetchEPCCertificate, EPCData, EPCMeasureSuggestion } from '../../src/services/epcApi';
import { buildReportHtml, buildEmailHtml, downloadReport, generatePdfBase64 } from '../../src/services/generateReport';
import { sendEmail } from '../../src/services/email';
import { WebView } from 'react-native-webview';

type AvailSettings = { start_time: string; end_time: string; call_duration_mins: number; gap_mins: number; days_of_week: number[]; advance_days: number };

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
type BookingType = 'energy' | 'grant' | 'survey';
type SearchState = 'idle' | 'searching' | 'selecting';

const STEP_LABELS = ['Client & Property', 'Property Details', 'Improvements', 'Confirm', 'Book'];

const BOOKING_CONFIG: Record<BookingType, { title: string; subtitle: string; icon: React.ReactNode }> = {
  energy: {
    title: 'Book a Free Energy Advisor Call',
    subtitle: 'A free service operated by Improveasy to discuss the findings from your energy report and help you save money.',
    icon: <CallIcon size={40} color={COLORS.LIME} />,
  },
  grant: {
    title: 'Book a Free Grant Check Call',
    subtitle: 'Speak with a Grant Advisor about available government grants and funding for your recommended measures.',
    icon: '🎁',
  },
  survey: {
    title: 'Book a Free Property Survey',
    subtitle: 'Book a free survey to help arrange installation of your recommended measures.',
    icon: '🔍',
  },
};

function DiscountCodeCard({ code, compact }: { code: string; compact?: boolean }) {
  const handleCopy = () => {
    Share.share({ message: code });
  };
  return (
    <View style={dcStyles.box}>
      {!compact && (
        <Text style={dcStyles.label}>Discount Code</Text>
      )}
      <View style={dcStyles.row}>
        <Text style={dcStyles.code}>{code}</Text>
        <TouchableOpacity onPress={handleCopy} style={dcStyles.copyBtn} activeOpacity={0.7}>
          <Icons.send color={COLORS.NAVY} size={14} />
          <Text style={dcStyles.copyText}>Share</Text>
        </TouchableOpacity>
      </View>
      <Text style={dcStyles.note}>
        <Text style={{ fontWeight: '800' }}>10% off installation</Text> when booked today
      </Text>
    </View>
  );
}

const dcStyles = StyleSheet.create({
  box: { width: '100%', backgroundColor: COLORS.LIME, borderRadius: 12, padding: 14, gap: 6 },
  label: { fontSize: 10, fontWeight: '700', color: COLORS.NAVY, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  code: { flex: 1, fontSize: 30, fontWeight: '900', color: COLORS.NAVY, letterSpacing: 4 },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: `${COLORS.NAVY}18`, borderRadius: 8 },
  copyText: { fontSize: 12, fontWeight: '800', color: COLORS.NAVY },
  note: { fontSize: 12, color: COLORS.NAVY, lineHeight: 17, opacity: 0.85 },
});

const ProgressBar = ({ step }: { step: number }) => {
  const cur = step === 0 ? 1 : step === 1 ? 2 : step === 2 ? 3 : step === 3 ? 4 : 5;
  const targetFraction = (cur - 1) / (STEP_LABELS.length - 1);
  const animVal = useRef(new Animated.Value(targetFraction)).current;

  useEffect(() => {
    Animated.timing(animVal, {
      toValue: targetFraction,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [cur]);

  const fillWidth = animVal.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={ps.bar}>
      <View style={ps.track} pointerEvents="none">
        <Animated.View style={[ps.trackFill, { width: fillWidth }]} />
      </View>
      <View style={ps.stepsRow}>
        {STEP_LABELS.map((label, i) => {
          const n = i + 1;
          const active = cur === n;
          const done = cur > n;
          return (
            <View key={label} style={ps.step}>
              <View style={[ps.dot, done && ps.dotDone, active && ps.dotActive]}>
                <Text style={[ps.dotText, (done || active) && { color: COLORS.NAVY }]}>
                  {done ? '✓' : n}
                </Text>
              </View>
              <Text style={[ps.label, active && ps.labelActive]} numberOfLines={2}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default function EPCBuilderScreen() {
  const router = useRouter();
  const { session, profile, user } = useAuth();

  if (profile?.status === 'pending') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.NAVY, justifyContent: 'center', alignItems: 'center', padding: 32 }} edges={[]}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
          <Text style={{ fontSize: 28 }}>⏳</Text>
        </View>
        <Text style={{ fontSize: 20, fontWeight: '800', color: COLORS.WHITE, textAlign: 'center', marginBottom: 8 }}>Account Awaiting Approval</Text>
        <Text style={{ fontSize: 14, color: '#8ba3bc', textAlign: 'center', lineHeight: 20 }}>
          You'll be able to register properties once an admin approves your account. You'll receive an email when you're approved.
        </Text>
      </SafeAreaView>
    );
  }

  // Navigation steps
  const [step, setStep] = useState(0);

  // Client details
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  // Property search
  const [postcode, setPostcode] = useState('');
  const [manualMode, setManualMode] = useState(false);
  const [manualAddr1, setManualAddr1] = useState('');
  const [manualAddr2, setManualAddr2] = useState('');
  const [manualTown, setManualTown] = useState('');
  const [manualPostcode, setManualPostcode] = useState('');

  // EPC API state
  const [searchState, setSearchState] = useState<SearchState>('idle');
  const [epcResults, setEpcResults] = useState<EPCData[]>([]);
  const [epcData, setEpcData] = useState<EPCData | null>(null);
  const [epcSuggestions, setEpcSuggestions] = useState<Record<number, EPCMeasureSuggestion>>({});

  // Improvements
  const [selectedMeasures, setSelectedMeasures] = useState<number[]>([]);
  const [infoMeasureId, setInfoMeasureId] = useState<number | null>(null);

  // Report preview
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [sendingReport, setSendingReport] = useState(false);
  const [downloadingReport, setDownloadingReport] = useState(false);

  // Booking
  const [bookingType, setBookingType] = useState<BookingType>('energy');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [bookingDone, setBookingDone] = useState(false);
  const [availSettings, setAvailSettings] = useState<AvailSettings | null>(null);
  const [blockedDates, setBlockedDates] = useState<Set<string>>(new Set());
  const [takenSlots, setTakenSlots] = useState<Set<string>>(new Set());
  const [jobId, setJobId] = useState<string | null>(null);
  const [discountCodeInput, setDiscountCodeInput] = useState('');
  const [discountValid, setDiscountValid] = useState<boolean | null>(null);
  const [discountLoading, setDiscountLoading] = useState(false);

  // Generating animation
  const [showGenerating, setShowGenerating] = useState(false);
  const [generatingDone, setGeneratingDone] = useState(false);

  // Email editing on confirm step
  const [editingEmail, setEditingEmail] = useState(false);
  const [editEmailValue, setEditEmailValue] = useState('');

  // Report sent guard — prevents double-lead creation
  const [reportSent, setReportSent] = useState(false);

  // Booking step extras
  const [consentTicked, setConsentTicked] = useState(false);
  const [referrerApplied, setReferrerApplied] = useState(false);

  const resetAll = () => {
    setStep(0); setPostcode(''); setManualMode(false);
    setManualAddr1(''); setManualAddr2(''); setManualTown(''); setManualPostcode('');
    setSearchState('idle'); setEpcResults([]); setEpcData(null); setEpcSuggestions({});
    setClientName(''); setClientEmail(''); setClientPhone('');
    setSelectedMeasures([]); setInfoMeasureId(null);
    setBookingType('energy'); setSelectedDate(null); setSelectedTime(null); setBookingDone(false);
    setAvailSettings(null); setBlockedDates(new Set()); setTakenSlots(new Set()); setJobId(null);
    setDiscountCodeInput(''); setDiscountValid(null); setDiscountLoading(false);
    setPreviewHtml(null); setSendingReport(false); setDownloadingReport(false);
    setShowGenerating(false); setGeneratingDone(false);
    setEditingEmail(false); setEditEmailValue('');
    setConsentTicked(false); setReferrerApplied(false);
    setReportSent(false);
  };

  const completedRef = useRef(false);
  const step2ScrollRef = useRef<ScrollView>(null);
  const epcScrollRef = useRef<ScrollView>(null);
  useEffect(() => { if (step >= 5) completedRef.current = true; }, [step]);
  useEffect(() => {
    if (!generatingDone) return;
    const t = setTimeout(() => {
      setShowGenerating(false);
      setBookingType('energy');
      setStep(6);
    }, 1500);
    return () => clearTimeout(t);
  }, [generatingDone]);
  useEffect(() => {
    if (step === 2) epcScrollRef.current?.scrollTo({ y: 0, animated: false });
    if (step === 3) step2ScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);
  useEffect(() => {
    if (step !== 6) return;
    const today = new Date().toISOString().split('T')[0];
    const DEFAULT_SETTINGS: AvailSettings = {
      start_time: '09:00', end_time: '17:00',
      call_duration_mins: 30, gap_mins: 60,
      days_of_week: [1,2,3,4,5], advance_days: 60,
    };
    Promise.all([
      supabase.from('availability_settings').select('*').eq('id', 1).single(),
      supabase.from('blocked_dates').select('date'),
      supabase.from('bookings').select('booking_date, booking_time').not('booking_date', 'is', null).gte('booking_date', today),
    ]).then(([settRes, blockedRes, bookingsRes]) => {
      setAvailSettings((settRes.data as AvailSettings) ?? DEFAULT_SETTINGS);
      if (blockedRes.data) setBlockedDates(new Set(blockedRes.data.map((d: any) => d.date)));
      if (bookingsRes.data) setTakenSlots(new Set(bookingsRes.data.map((b: any) => `${b.booking_date}|${b.booking_time}`)));
    });
  }, [step]);

  useFocusEffect(useCallback(() => {
    if (completedRef.current) { resetAll(); completedRef.current = false; }
  }, []));

  const getMeasure = (id: number) => {
    const base = MEASURES.find(m => m.id === id)!;
    const suggestion = epcSuggestions[id];
    if (suggestion?.saving) return { ...base, saving: suggestion.saving };
    return base;
  };

  // ── Search / EPC API ──────────────────────────────────────────────────────

  const handleSearch = async () => {
    if (manualMode) {
      if (!manualAddr1.trim() || !manualTown.trim() || !manualPostcode.trim()) {
        Alert.alert('Required', 'Please fill in all address fields.'); return;
      }
      // Go straight to improvements with no EPC data
      setEpcData(null);
      setStep(2);
      return;
    }

    if (!postcode.trim()) { Alert.alert('Required', 'Please enter a postcode to search.'); return; }

    setStep(1);
    setSearchState('searching');

    try {
      const results = await searchEPCByPostcode(postcode);
      if (results.length === 0) {
        setStep(0);
        setSearchState('idle');
        Alert.alert(
          'No EPC Found',
          `No EPC records found for postcode ${postcode.toUpperCase()}.\n\nPlease enter the address manually.`,
          [{ text: 'Enter Manually', onPress: () => setManualMode(true) }, { text: 'Try Again', style: 'cancel' }]
        );
        return;
      }
      if (results.length === 1) {
        setEpcData(results[0]);
        setStep(2);
        if (results[0].lmkKey) {
          fetchEPCCertificate(results[0].lmkKey, results[0])
            .then(({ epc, suggestions }) => { setEpcData(epc); setEpcSuggestions(suggestions); })
            .catch(() => {});
        }
      } else {
        setEpcResults(results);
        setSearchState('selecting');
      }
    } catch (err: any) {
      setStep(0);
      setSearchState('idle');
      const msg = err?.message || String(err);
      console.log('[EPC] Search error:', msg);

      let detail = 'Could not connect to the EPC register. Please check your internet connection and try again.';
      if (msg.includes('EPC_HTTP_401') || msg.includes('EPC_HTTP_403')) {
        detail = 'EPC register authentication failed (401/403). Please contact support.';
      } else if (msg.includes('EPC_HTTP_')) {
        detail = `EPC register returned an error (${msg}). Please try again.`;
      }

      Alert.alert(
        'Search Failed',
        detail,
        [{ text: 'Enter Manually', onPress: () => setManualMode(true) }, { text: 'Retry', style: 'cancel' }]
      );
    }
  };

  const handleSelectAddress = (result: EPCData) => {
    setEpcData(result);
    setStep(2);
    if (result.lmkKey) {
      fetchEPCCertificate(result.lmkKey, result)
        .then(({ epc, suggestions }) => { setEpcData(epc); setEpcSuggestions(suggestions); })
        .catch(() => {});
    }
  };

  // ── Improvements ─────────────────────────────────────────────────────────

  const toggleMeasure = (id: number) => {
    setSelectedMeasures(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  };

  const selectedMeasureData = selectedMeasures.map(id => getMeasure(id));
  const totalSaving = selectedMeasureData.reduce((s, m) => s + m.saving, 0);

  const reportInput = {
    clientName,
    clientEmail,
    clientPhone,
    address: epcData?.address || [manualAddr1, manualAddr2, manualTown, manualPostcode].filter(Boolean).join(', '),
    epcData,
    measures: selectedMeasureData,
    assessorName: profile?.name,
    assessorBusiness: profile?.business,
    referrerCode: profile?.referrer_code,
    logoUrl: profile?.logo_url,
    showLogo: profile?.show_logo_on_report ?? true,
  };

  const handleGenerate = () => {
    if (!clientName.trim()) { Alert.alert('Required', 'Please enter the client name before generating the report.'); return; }
    if (!clientEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      Alert.alert('Required', 'Please enter a valid client email address before generating the report.'); return;
    }
    if (!clientPhone.trim()) { Alert.alert('Required', 'Please enter the client phone number before generating the report.'); return; }
    setStep(4);
  };

  const handlePreview = () => {
    setPreviewHtml(buildReportHtml(reportInput));
  };

  const handleDownloadReport = async () => {
    setDownloadingReport(true);
    try {
      await downloadReport(reportInput);
    } catch (err: any) {
      if (!String(err).includes('cancel') && !String(err).includes('Cancel')) {
        Alert.alert('Download Error', 'Could not download the report. Please try again.');
      }
    }
    setDownloadingReport(false);
  };

  const handleSendReport = async () => {
    setSendingReport(true);
    setShowGenerating(true);
    setGeneratingDone(false);
    if (session?.user) {
      const address = epcData?.address || [manualAddr1, manualAddr2, manualTown, manualPostcode].filter(Boolean).join(', ');
      const commission = selectedMeasureData.reduce((s, m) => s + (m.commission ?? 0), 0);
      const currentRating = epcData?.currentRating || '';
      const potentialRating = epcData?.potentialRating || '';
      const [jobResult, pdfBase64] = await Promise.all([
        supabase.from('jobs').insert({
          user_id: session.user.id,
          client_name: clientName.trim(),
          client_email: clientEmail.trim(),
          client_phone: clientPhone.trim(),
          address,
          measures: selectedMeasureData.map(m => ({ id: m.id, name: m.name, saving: m.saving, cashPrice: m.cashPrice })),
          total_saving: totalSaving,
          commission,
          status: 'lead_created',
          current_epc_rating: currentRating,
          potential_epc_rating: potentialRating,
        }).select('id').single(),
        generatePdfBase64(reportInput),
      ]);
      if (jobResult.data) setJobId(jobResult.data.id);
      await sendEmail({
        type: 'energy_report',
        to: clientEmail.trim(),
        clientName: clientName.trim(),
        reportHtml: buildEmailHtml(reportInput),
        pdfBase64: pdfBase64 ?? undefined,
      });
    }
    setSendingReport(false);
    setPreviewHtml(null);
    setGeneratingDone(true);
    setReportSent(true);
  };


  // ── EPC API results: address efficiency badge colours ─────────────────────

  const ratingColor = (r: string) => {
    const map: Record<string, string> = {
      A: '#00a651', B: '#69b531', C: '#c3d525',
      D: '#ffd500', E: '#fca428', F: '#f15a24', G: '#ed1c24',
    };
    return map[r] || COLORS.GRAY400;
  };

  // ─────────────────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  // REPORT PREVIEW MODAL
  // ─────────────────────────────────────────────────────────────────────────
  if (previewHtml) {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <View style={previewStyles.header}>
          <TouchableOpacity onPress={() => setPreviewHtml(null)} style={previewStyles.closeBtn}>
            <Icons.arrowl color={COLORS.NAVY} size={16} />
            <Text style={previewStyles.closeBtnText}>Back</Text>
          </TouchableOpacity>
          <Text style={previewStyles.headerTitle}>Report Preview</Text>
          <View style={{ width: 60 }} />
        </View>

        <TouchableOpacity
          onPress={handleSendReport}
          disabled={sendingReport || reportSent}
          style={[previewStyles.topSendBtn, reportSent && { opacity: 0.5 }]}
          activeOpacity={0.85}
        >
          <Text style={previewStyles.topSendBtnText}>
            {reportSent ? '✓  Report Sent' : sendingReport ? 'Sending…' : '📤  Register Property – Send Free Energy Report'}
          </Text>
        </TouchableOpacity>

        <WebView
          source={{ html: previewHtml }}
          style={{ flex: 1 }}
          scalesPageToFit
          showsVerticalScrollIndicator={false}
        />

        <View style={previewStyles.footer}>
          <Button variant="ghost" onPress={() => setPreviewHtml(null)} style={previewStyles.editBtn}>
            ← Back
          </Button>
        </View>
      </SafeAreaView>
    );
  }

  const handleApplyDiscount = async () => {
    const code = discountCodeInput.trim().toUpperCase();
    if (!code) return;
    setDiscountLoading(true);
    const { data } = await supabase.from('profiles').select('id').eq('referrer_code', code).maybeSingle();
    setDiscountValid(!!data);
    setDiscountLoading(false);
  };

  // STEP 5 — Booking
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 6) {
    const bk = BOOKING_CONFIG[bookingType];
    const today = new Date().toISOString().split('T')[0];

    // Build available dates: working days, not blocked, with at least one free slot
    const availableDatesSet = new Set<string>();
    if (availSettings) {
      for (let i = 0; i < availSettings.advance_days; i++) {
        const d = new Date(); d.setDate(d.getDate() + i);
        const ds = d.toISOString().split('T')[0];
        if (!availSettings.days_of_week.includes(d.getDay())) continue;
        if (blockedDates.has(ds)) continue;
        const slots = generateTimeSlots(availSettings.start_time, availSettings.end_time, availSettings.call_duration_mins, availSettings.gap_mins);
        if (slots.some(t => !takenSlots.has(`${ds}|${t}`))) availableDatesSet.add(ds);
      }
    }

    const slotsForDate = (availSettings && selectedDate)
      ? generateTimeSlots(availSettings.start_time, availSettings.end_time, availSettings.call_duration_mins, availSettings.gap_mins)
          .filter(t => !takenSlots.has(`${selectedDate}|${t}`))
      : [];

    const selectedDateObj = selectedDate ? new Date(selectedDate + 'T12:00:00') : null;
    const selectedDayStr = selectedDateObj
      ? selectedDateObj.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
      : null;

    const markedDates: Record<string, any> = {};
    availableDatesSet.forEach(d => { markedDates[d] = { marked: true, dotColor: COLORS.LIME }; });
    if (selectedDate) {
      markedDates[selectedDate] = { ...(markedDates[selectedDate] || {}), selected: true, selectedColor: COLORS.NAVY };
    }

    const hasAvailability = availableDatesSet.size > 0;

    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <ProgressBar step={4} />
          {bookingDone ? (
            <Card style={styles.successCard}>
              <View style={styles.successIcon}><Icons.chkcirc color={COLORS.LIME} size={64} /></View>
              <Text style={styles.successTitle}>Free Energy Advice Call</Text>
              <Text style={styles.successText}>
                Your booking is confirmed. One of the Improveasy team will be in touch to confirm the appointment.
              </Text>
              <View style={styles.bookingDetailCard}>
                {[
                  { label: 'Resident', value: clientName },
                  { label: 'Address', value: reportInput.address },
                  { label: 'Date', value: selectedDayStr },
                  { label: 'Time', value: selectedTime ?? '—' },
                  { label: 'Referrer Code', value: discountValid ? discountCodeInput.trim().toUpperCase() : profile?.referrer_code ?? '—' },
                  { label: 'Job Status', value: 'Call Booked' },
                  { label: 'Commission', value: 'Pending' },
                ].map(({ label, value }) => (
                  <View key={label} style={styles.bookingDetailRow}>
                    <Text style={styles.bookingDetailLabel}>{label}</Text>
                    <Text style={styles.bookingDetailValue}>{value}</Text>
                  </View>
                ))}
              </View>
              <Button onPress={resetAll} full variant="ghost" size="sm">Start New Registration</Button>
            </Card>
          ) : (
            <Card style={styles.bookCard}>
              <View style={styles.grantFlaggedBox}>
                <Text style={styles.grantFlaggedTitle}>🎁 Free Energy Grant Flagged</Text>
                <Text style={styles.grantFlaggedBody}>This property has been potentially flagged for a free Government Grant.</Text>
              </View>
              <View style={styles.feeInfoBox}>
                <Text style={styles.feeInfoTitle}>💷 Free £100 assessment fee</Text>
                <Text style={styles.feeInfoBody}>A refund will be returned to the resident on booking a call should any improvements go ahead.</Text>
              </View>
              <View style={styles.bookEmojiWrap}>{bk.icon}</View>
              <Text style={styles.bookTitle}>{bk.title}</Text>
              <Text style={styles.bookSubtitle}>{bk.subtitle}</Text>

              {!availSettings ? (
                <View style={styles.noSlotsCard}>
                  <Text style={styles.noSlotsEmoji}>⏳</Text>
                  <Text style={styles.noSlotsTitle}>Loading availability…</Text>
                </View>
              ) : !hasAvailability ? (
                <View style={styles.noSlotsCard}>
                  <Text style={styles.noSlotsEmoji}>📅</Text>
                  <Text style={styles.noSlotsTitle}>No slots available right now</Text>
                  <Text style={styles.noSlotsBody}>Check back soon — new availability is added regularly.</Text>
                </View>
              ) : (
                <>
                  <Text style={styles.bookSectionLabel}>Select a Date</Text>
                  <Text style={styles.bookCalendarHint}>Dates with available slots are marked •</Text>
                  <View style={styles.calendarWrap}>
                    <Calendar
                      current={selectedDate ?? today}
                      minDate={today}
                      onDayPress={(day: any) => {
                        if (availableDatesSet.has(day.dateString)) {
                          setSelectedDate(day.dateString);
                          setSelectedTime(null);
                        }
                      }}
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
                        monthTextColor: COLORS.GRAY900,
                        textMonthFontWeight: '800',
                        textDayFontWeight: '600',
                        textDayHeaderFontWeight: '700',
                        textDisabledColor: COLORS.GRAY200,
                      }}
                    />
                  </View>

                  {selectedDate && (
                    <>
                      <Text style={styles.bookSectionLabel}>
                        Available Times — {selectedDayStr}
                      </Text>
                      <View style={styles.slotGrid}>
                        {slotsForDate.map(time => (
                          <TouchableOpacity
                            key={time}
                            onPress={() => setSelectedTime(time)}
                            style={[styles.slotBtn, selectedTime === time && styles.slotBtnActive]}
                          >
                            <Text style={[styles.slotBtnText, selectedTime === time && styles.slotBtnTextActive]}>
                              {time}
                            </Text>
                          </TouchableOpacity>
                        ))}
                        {slotsForDate.length === 0 && (
                          <Text style={styles.noSlots}>No available times on this date.</Text>
                        )}
                      </View>
                    </>
                  )}
                </>
              )}

              {/* Referrer code — mandatory */}
              <View style={styles.referrerMandatoryBox}>
                <Text style={styles.referrerLabel}>Your referrer code — apply for 10% off</Text>
                <View style={styles.referrerRow}>
                  <View style={styles.referrerCodeDisplay}>
                    <Text style={styles.referrerCodeText}>{profile?.referrer_code ?? ''}</Text>
                  </View>
                  {!referrerApplied ? (
                    <TouchableOpacity onPress={() => { setDiscountCodeInput(profile?.referrer_code ?? ''); setReferrerApplied(true); setDiscountValid(true); }} style={styles.applyBtn}>
                      <Text style={styles.applyBtnText}>Apply</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.appliedBadge}>
                      <Icons.check color={COLORS.LIME} size={14} />
                      <Text style={styles.appliedText}>Applied</Text>
                    </View>
                  )}
                </View>
                {referrerApplied && <Text style={styles.referrerAppliedNote}>✓ 10% off applied — your client saves on installation</Text>}
              </View>

              {/* Consent checkbox */}
              <TouchableOpacity onPress={() => setConsentTicked(!consentTicked)} style={styles.consentRow} activeOpacity={0.8}>
                <View style={[styles.consentBox, consentTicked && styles.consentBoxChecked]}>
                  {consentTicked && <Icons.check color={COLORS.WHITE} size={12} />}
                </View>
                <Text style={styles.consentText}>I confirm the resident has agreed to be contacted by Improveasy.</Text>
              </TouchableOpacity>

              <View style={styles.bookActions}>
                <Button onPress={async () => {
                  if (!selectedDate || !selectedTime || !session?.user) return;
                  const day = new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
                  const appliedCode = discountValid ? discountCodeInput.trim().toUpperCase() : null;
                  await Promise.all([
                    supabase.from('bookings').insert({
                      user_id: session.user.id,
                      job_id: jobId,
                      booking_type: bookingType,
                      client_name: clientName,
                      client_email: clientEmail,
                      client_phone: clientPhone,
                      booking_date: selectedDate,
                      booking_time: selectedTime,
                      booking_day: day,
                      referrer_code: appliedCode,
                      notes: '',
                    }),
                    supabase.from('jobs').update({ status: 'booking_sent' }).eq('id', jobId),
                  ]);
                  sendEmail({
                    type: 'booking_confirmation',
                    to: clientEmail,
                    clientName,
                    bookingType,
                    slotDay: day,
                    slotTime: selectedTime,
                  });
                  setBookingDone(true);
                }} disabled={!selectedTime || !referrerApplied || !consentTicked} full>
                  Confirm Booking
                </Button>
              </View>
            </Card>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ── Generating Guide Animation screen ─────────────────────────────────────
  if (showGenerating) {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={[styles.scrollContent, { justifyContent: 'center', minHeight: '100%' }]}>
          <View style={styles.generatingWrap}>
            <View style={styles.generatingCircle}>
              {!generatingDone ? (
                <ActivityIndicator color={COLORS.LIME} size="large" />
              ) : (
                <Icons.chkcirc color={COLORS.LIME} size={56} />
              )}
            </View>
            <Text style={styles.generatingTitle}>
              {generatingDone ? 'Complete!' : 'Generating personalised Free Energy Improvement Guide'}
            </Text>
            <Text style={styles.generatingSubtitle}>
              {generatingDone
                ? 'Your Free Energy Improvement Guide has been created and sent to your client.'
                : 'Please wait while we build your client\'s personalised report…'}
            </Text>
            {generatingDone && (
              <Text style={[styles.generatingNote, { marginTop: 12 }]}>
                Proceeding to booking…
              </Text>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 4 — Report sent + 3 booking options
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 5) {
    const goBook = (type: BookingType) => {
      setBookingType(type);
      setSelectedDate(null);
      setSelectedTime(null);
      setBookingDone(false);
      setStep(6);
    };

    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <ProgressBar step={4} />

          {/* Success card */}
          <Card style={styles.successCard}>
            <View style={styles.successIcon}><Icons.chkcirc color={COLORS.LIME} size={56} /></View>
            <Text style={styles.successTitle}>Free Energy Report Sent!</Text>
            <Text style={styles.successText}>
              A personalised bespoke Free Energy Report has been emailed to{' '}
              <Text style={{ fontWeight: '700' }}>{clientName}</Text> at{' '}
              <Text style={{ fontWeight: '700' }}>{clientEmail}</Text>.
            </Text>
            <Card style={styles.successSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Client</Text>
                <Text style={styles.summaryValue}>{clientName}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Measures</Text>
                <Text style={styles.summaryValue}>{selectedMeasureData.length} selected</Text>
              </View>
            </Card>
          </Card>

          {profile?.referrer_code && (
            <DiscountCodeCard code={profile.referrer_code} />
          )}

          {/* Booking option 1 — Energy Advisor Call (Navy / Lime) */}
          <TouchableOpacity onPress={() => goBook('energy')} activeOpacity={0.85}>
            <View style={styles.bookingCard1}>
              <View style={styles.bookingCardInner}>
                <View style={styles.bookingIconWrap1}>
                  <CallIcon size={26} color={COLORS.NAVY} />
                </View>
                <View style={styles.bookingOptionText}>
                  <Text style={styles.bookingTitle1}>Book a Free Energy Advisor Call</Text>
                  <Text style={styles.bookingBody1}>
                    A free service operated by Improveasy to discuss the findings from your energy report and help you save money.
                  </Text>
                </View>
              </View>
              <Icons.chevr color={COLORS.NAVY} size={14} />
            </View>
          </TouchableOpacity>

          {/* Booking option 2 — Grant Check Call (Green) */}
          <TouchableOpacity onPress={() => goBook('grant')} activeOpacity={0.85}>
            <View style={styles.bookingCard2}>
              <View style={styles.bookingCardInner}>
                <View style={styles.bookingIconWrap2}>
                  <Text style={styles.bookingOptionEmoji}>🎁</Text>
                </View>
                <View style={styles.bookingOptionText}>
                  <Text style={styles.bookingTitle2}>Check for Free Energy Grants</Text>
                  <Text style={styles.bookingBody2}>
                    Book a call with a Grant Advisor to check eligibility for ECO4, BUS voucher, and other government grants.
                  </Text>
                </View>
              </View>
              <Icons.chevr color={COLORS.LIME} size={14} />
            </View>
          </TouchableOpacity>

          {/* Booking option 3 — Book Survey (Teal) */}
          <TouchableOpacity onPress={() => goBook('survey')} activeOpacity={0.85}>
            <View style={styles.bookingCard3}>
              <View style={styles.bookingCardInner}>
                <View style={styles.bookingIconWrap3}>
                  <Text style={styles.bookingOptionEmoji}>🔍</Text>
                </View>
                <View style={styles.bookingOptionText}>
                  <Text style={styles.bookingTitle3}>Book a Free Property Survey</Text>
                  <Text style={styles.bookingBody3}>
                    Book a free survey to help arrange installation of your recommended measures.
                  </Text>
                </View>
              </View>
              <Icons.chevr color="#0891b2" size={14} />
            </View>
          </TouchableOpacity>

          {/* New registration at very bottom */}
          <Button onPress={resetAll} variant="ghost" full>Start New Registration</Button>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 1 — Loading / Address Picker
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 1) {
    // Address picker
    if (searchState === 'selecting') {
      return (
        <SafeAreaView style={styles.container} edges={[]}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <ProgressBar step={1} />
            <Button onPress={() => { setStep(0); setSearchState('idle'); }} variant="ghost" size="sm" style={styles.backBtn}>
              <Icons.arrowl color={COLORS.WHITE} size={14} /> Back to Search
            </Button>
            <Card style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Select Your Property</Text>
              <Text style={styles.pickerSubtitle}>
                {epcResults.length} {epcResults.length === 1 ? 'property' : 'properties'} found for{' '}
                <Text style={{ fontWeight: '800' }}>{postcode.toUpperCase()}</Text>
              </Text>
            </Card>
            {epcResults.map((result, i) => (
              <TouchableOpacity key={result.lmkKey || i} onPress={() => handleSelectAddress(result)} activeOpacity={0.8}>
                <Card style={styles.addressCard}>
                  <View style={styles.addressCardInner}>
                    <View style={styles.addressCardText}>
                      <Text style={styles.addressCardAddr}>{result.address}</Text>
                      <Text style={styles.addressCardMeta}>
                        {result.propertyType ? `${result.propertyType} · ` : ''}Lodged: {result.lodgementDate || 'Unknown'}
                      </Text>
                    </View>
                    <View style={[styles.ratingBadge, { backgroundColor: ratingColor(result.currentRating) }]}>
                      <Text style={styles.ratingBadgeText}>{result.currentRating || '?'}</Text>
                    </View>
                    <Icons.chevr color={`${COLORS.WHITE}44`} size={13} />
                  </View>
                </Card>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => { setStep(0); setManualMode(true); setSearchState('idle'); }} style={styles.manualLink}>
              <Icons.edit color={COLORS.LIME} size={13} />
              <Text style={styles.manualLinkText}>Not in the list? Enter address manually</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      );
    }

    // Loading spinner
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ProgressBar step={1} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.LIME} style={{ marginBottom: 16 }} />
          <Text style={styles.loadingTitle}>Searching EPC Register…</Text>
          <Text style={styles.loadingText}>
            Checking the national EPC register for {postcode.toUpperCase()}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Confirm Improvements
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 4) {
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <ProgressBar step={3} />
          <Button onPress={() => setStep(3)} variant="ghost" size="sm" style={styles.backBtn}>
            <Icons.arrowl color={COLORS.WHITE} size={14} /> Back to Improvements
          </Button>

          <TouchableOpacity onPress={handleSendReport} disabled={sendingReport || reportSent} activeOpacity={0.85} style={[styles.bigSendBtn, reportSent && { opacity: 0.5 }]}>
            <Icons.send color={COLORS.NAVY} size={16} />
            <Text style={styles.bigSendBtnText}>
              {reportSent ? '✓  Report Sent' : sendingReport ? 'Sending…' : 'Register Property & Send Free Energy Guide'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.confirmDescText}>
            Register this property for a Free Energy Information Guide. This guide contains useful information about possible improvements that you have identified.
          </Text>

          <Card style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Confirm & Send</Text>
            <Text style={styles.confirmSubtitle}>
              A Free Energy Report will be sent to{' '}
              <Text style={{ fontWeight: '800' }}>{clientName}</Text> at{' '}
            </Text>
            {editingEmail ? (
              <View style={styles.editEmailRow}>
                <TextInput
                  style={styles.editEmailInput}
                  value={editEmailValue}
                  onChangeText={setEditEmailValue}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => { setClientEmail(editEmailValue); setEditingEmail(false); }}
                  style={styles.editEmailSaveBtn}
                >
                  <Text style={styles.editEmailSaveBtnText}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingEmail(false)} style={styles.editEmailCancelBtn}>
                  <Text style={styles.editEmailCancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emailDisplayRow}>
                <Text style={{ fontWeight: '800', color: COLORS.WHITE }}>{clientEmail}</Text>
                <TouchableOpacity
                  onPress={() => { setEditEmailValue(clientEmail); setEditingEmail(true); }}
                  style={styles.editEmailBtn}
                >
                  <Text style={styles.editEmailBtnText}>Edit</Text>
                </TouchableOpacity>
              </View>
            )}
            <Text style={styles.confirmAddress}>{reportInput.address}</Text>

            <View style={styles.confirmDivider} />

            <Text style={styles.confirmMeasuresLabel}>Selected Improvements ({selectedMeasureData.length})</Text>
            {selectedMeasureData.map(m => (
              <View key={m.id} style={styles.confirmMeasureRow}>
                <Text style={styles.confirmMeasureIcon}>{m.icon}</Text>
                <Text style={styles.confirmMeasureName}>{m.name}</Text>
              </View>
            ))}
          </Card>

          <TouchableOpacity onPress={handlePreview} style={styles.previewLink}>
            <Icons.file color={COLORS.NAVY} size={13} />
            <Text style={styles.previewLinkText}>Preview Report</Text>
          </TouchableOpacity>

        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Improvements
  // ─────────────────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  // STEP 3 — Improvements
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 3) {
    const infoMeasure = infoMeasureId != null ? MEASURES.find(m => m.id === infoMeasureId) : null;
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView ref={step2ScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ProgressBar step={2} />

          <View style={styles.improvementsTopRow}>
            <Button onPress={() => setStep(2)} variant="ghost" size="sm">
              <Icons.arrowl color={COLORS.WHITE} size={14} /> Back
            </Button>
            <TouchableOpacity
              onPress={() => {
                if (selectedMeasures.length === MEASURES.length) {
                  setSelectedMeasures([]);
                } else {
                  setSelectedMeasures(MEASURES.map(m => m.id));
                }
              }}
              style={styles.selectAllBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.selectAllBtnText}>
                {selectedMeasures.length === MEASURES.length ? '✕  Deselect All' : '✓  Select All'}
              </Text>
            </TouchableOpacity>
          </View>

          {!epcData && (
            <Card style={styles.noEpcCard}>
              <Text style={styles.noEpcTitle}>No EPC Data Found</Text>
              <Text style={styles.noEpcBody}>
                No EPC record was found for this property. Please review each measure, use the edit icon to enter the correct values, and select the measures you recommend.
              </Text>
            </Card>
          )}

          <Text style={styles.measuresTitle}>Select at least one recommended Energy Improvement</Text>

          <TouchableOpacity onPress={handleGenerate} disabled={selectedMeasures.length === 0} activeOpacity={0.85}
            style={[styles.bigSendBtn, selectedMeasures.length === 0 && { opacity: 0.4 }]}>
            <Icons.send color={COLORS.NAVY} size={16} />
            <Text style={styles.bigSendBtnText}>Continue to Property Registration</Text>
          </TouchableOpacity>

          {MEASURES.map(measure => {
            const isSelected = selectedMeasures.includes(measure.id);
            const isBUS = measure.grantName === 'BUS Voucher';

            return (
              <TouchableOpacity
                key={measure.id}
                onPress={() => toggleMeasure(measure.id)}
                activeOpacity={0.85}
              >
              <Card style={[styles.measureCard, isSelected && styles.measureCardSelected]}>
                <View style={styles.measureHeader}>
                  <View style={[styles.measureCheckbox, isSelected && styles.measureCheckboxSelected]}>
                    {isSelected && <Icons.check color={COLORS.WHITE} size={13} />}
                  </View>

                  <Text style={styles.measureIcon}>{measure.icon}</Text>

                  <View style={styles.measureInfo}>
                    <Text style={styles.measureName}>{measure.name}</Text>
                    {measure.grant && measure.grantName && (
                      isBUS
                        ? <View style={styles.busVoucherTag}><Text style={styles.busVoucherTagText}>🏆 BUS Voucher Available</Text></View>
                        : <Text style={styles.grantTag}>🎁 {measure.grantName}</Text>
                    )}
                  </View>

                  <TouchableOpacity
                    onPress={() => setInfoMeasureId(measure.id)}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    style={styles.iconBtn}
                  >
                    <Icons.info color={`${COLORS.WHITE}55`} size={15} />
                  </TouchableOpacity>
                </View>

                <Text style={styles.measureDesc}>{measure.desc}</Text>
                <Text style={styles.measureImproveasyNote}>Pricing and detailed savings projections will be provided by Improveasy.</Text>
              </Card>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity onPress={handleGenerate} disabled={selectedMeasures.length === 0} activeOpacity={0.85}
            style={[styles.bigSendBtn, selectedMeasures.length === 0 && { opacity: 0.4 }]}>
            <Icons.send color={COLORS.NAVY} size={16} />
            <Text style={styles.bigSendBtnText}>Continue to Property Registration</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Info modal */}
        <Modal visible={!!infoMeasure} animationType="slide" presentationStyle="pageSheet" transparent={false}>
          <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.WHITE }}>
            <View style={styles.infoModalHeader}>
              <Text style={styles.infoModalTitle}>{infoMeasure?.name}</Text>
              <TouchableOpacity onPress={() => setInfoMeasureId(null)}>
                <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
              <Text style={styles.infoModalEmoji}>{infoMeasure?.icon}</Text>
              <Text style={styles.infoModalBody}>{infoMeasure?.desc}</Text>
              {infoMeasure?.grant && infoMeasure?.grantName && (
                <View style={infoMeasure.grantName === 'BUS Voucher' ? styles.infoGrantBoxBUS : styles.infoGrantBox}>
                  <Text style={infoMeasure.grantName === 'BUS Voucher' ? styles.infoGrantTitleBUS : styles.infoGrantTitle}>
                    {infoMeasure.grantName === 'BUS Voucher' ? '🏆 BUS Voucher' : `🎁 ${infoMeasure.grantName}`}
                  </Text>
                  <Text style={infoMeasure.grantName === 'BUS Voucher' ? styles.infoGrantBodyBUS : styles.infoGrantBody}>
                    {infoMeasure.grantName === 'BUS Voucher'
                      ? "This measure qualifies for the Government's Boiler Upgrade Scheme (BUS) — a free £7,500 voucher towards installation costs. We handle all the paperwork."
                      : 'This measure may qualify for a government grant or voucher scheme. Check eligibility with a Grant Advisor after sending the report.'}
                  </Text>
                </View>
              )}
            </ScrollView>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 2 — Property Details
  // ─────────────────────────────────────────────────────────────────────────
  if (step === 2) {
    const effColors: Record<string, { color: string; bg: string }> = {
      'Very Poor': { color: '#dc2626', bg: '#fef2f2' },
      'Poor':      { color: '#f97316', bg: '#fff7ed' },
      'Average':   { color: '#d97706', bg: '#fffbeb' },
      'Good':      { color: COLORS.LIME, bg: `${COLORS.LIME}20` },
      'Very Good': { color: '#0891b2', bg: '#ecfeff' },
      'N/A':       { color: COLORS.GRAY400, bg: COLORS.GRAY100 },
    };
    return (
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView ref={epcScrollRef} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ProgressBar step={1} />
          <Button onPress={() => setStep(0)} variant="ghost" size="sm" style={styles.backBtn}>
            <Icons.arrowl color={COLORS.WHITE} size={14} /> Back to Search
          </Button>
          <Button onPress={() => setStep(3)} full size="lg">
            Continue to Improvements <Icons.chevr color={COLORS.NAVY} size={13} />
          </Button>

          {/* EPC Property data — only when we have real data */}
          {epcData ? (
            <>
              {/* Rating header card */}
              <Card style={styles.epcCard}>
                <View style={styles.epcHeader}>
                  <Text style={styles.epcAddress}>{epcData.address}</Text>
                  <Text style={styles.epcDetails}>
                    {epcData.propertyType}{epcData.floorArea ? ` · ${epcData.floorArea}m²` : ''}
                  </Text>
                </View>
                <View style={styles.epcRatings}>
                  <View>
                    <Text style={styles.epcRatingLabel}>Current Rating</Text>
                    <EPCArrow rating={epcData.currentRating || getEPCRating(+epcData.currentScore)} score={epcData.currentScore} size="lg" />
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={styles.epcArrow}>→</Text>
                    {epcData.energyCostCurrent !== '0' && (
                      <View style={{ alignItems: 'center', marginTop: 8 }}>
                        <Text style={styles.costSideLabel}>Annual Cost</Text>
                        <Text style={[styles.costSideValue, { fontSize: 15 }]}>£{epcData.energyCostCurrent}<Text style={styles.costSideUnit}>/yr</Text></Text>
                        <Text style={[styles.costSideValue, { fontSize: 13, color: COLORS.LIME }]}>→ £{epcData.energyCostPotential}<Text style={[styles.costSideUnit, { color: COLORS.LIME }]}>/yr</Text></Text>
                      </View>
                    )}
                  </View>
                  <View>
                    <Text style={styles.epcRatingLabel}>Potential Rating</Text>
                    <EPCArrow rating={epcData.potentialRating || getEPCRating(+epcData.potentialScore)} score={epcData.potentialScore} size="lg" />
                  </View>
                </View>
              </Card>

              {/* Section: Property & EPC Scores */}
              <Card style={styles.detailCard}>
                <Text style={styles.detailTitle}>Property & EPC Scores</Text>
                <View style={styles.dataGrid}>
                  {([
                    ['Address',          epcData.address],
                    ['Postcode',         epcData.postcode],
                    ['Property Type',    epcData.propertyType],
                    ['Built Form',       epcData.builtForm],
                    ['Construction Age', epcData.constructionAge],
                    ['Floor Area (m²)',  epcData.floorArea],
                    ['Current EPC Score',   epcData.currentScore],
                    ['Potential EPC Score', epcData.potentialScore],
                    ['Tenure',           epcData.tenure],
                    ['Local Authority',  epcData.localAuthority],
                    ['Inspection Date',  epcData.inspectionDate],
                    ['Lodgement Date',   epcData.lodgementDate],
                  ] as [string, string][]).filter(([, v]) => !!v).map(([label, val]) => (
                    <View key={label} style={styles.dataCell}>
                      <Text style={styles.dataCellLabel}>{label}</Text>
                      <Text style={styles.dataCellValue}>{val}</Text>
                    </View>
                  ))}
                </View>
              </Card>

              {/* Section: Fabric — Walls & Roof */}
              {epcData.walls && (
                <Card style={styles.detailCard}>
                  <Text style={styles.detailTitle}>Fabric — Walls & Roof</Text>
                  {([
                    ['Walls',   epcData.walls,   epcData.wallsEnvEff,   epcData.wallsCurrEff],
                    ['Roof',    epcData.roof,    epcData.roofEnvEff,    epcData.roofCurrEff],
                    ['Floor',   epcData.floor,   epcData.floorEnvEff,   epcData.floorCurrEff],
                    ['Glazing', epcData.glazing, epcData.glazingEnvEff, epcData.glazingCurrEff],
                  ] as [string, string, string, string][]).filter(([, desc]) => !!desc).map(([label, desc, envEff, currEff], i) => {
                    const ec = effColors[currEff] || effColors['N/A'];
                    const ee = effColors[envEff] || effColors['N/A'];
                    return (
                      <View key={label} style={[styles.fabricRow, i > 0 && styles.componentRowBorder]}>
                        <Text style={styles.fabricLabel}>{label}</Text>
                        <Text style={styles.fabricDesc}>{desc}</Text>
                        <View style={styles.fabricEffRow}>
                          <View style={styles.fabricEffCol}>
                            <Text style={styles.effSubLabel}>Env. Eff.</Text>
                            <View style={[styles.effBadge, { backgroundColor: ee.bg }]}>
                              <Text style={[styles.effBadgeText, { color: ee.color }]}>{envEff}</Text>
                            </View>
                          </View>
                          <View style={styles.fabricEffCol}>
                            <Text style={styles.effSubLabel}>Curr. Eff.</Text>
                            <View style={[styles.effBadge, { backgroundColor: ec.bg }]}>
                              <Text style={[styles.effBadgeText, { color: ec.color }]}>{currEff}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </Card>
              )}

              {/* Section: Heating & Hot Water */}
              {epcData.mainHeat && (
                <Card style={styles.detailCard}>
                  <Text style={styles.detailTitle}>Heating & Hot Water</Text>
                  {([
                    ['Main Heat',    epcData.mainHeat,        epcData.mainHeatEnvEff,    epcData.mainHeatCurrEff],
                    ['Heat Control', epcData.mainHeatControl, epcData.mainHeatCtrlEnvEff, epcData.mainHeatCtrlCurrEff],
                    ['Hot Water',    epcData.hotWater,        epcData.hotWaterEnvEff,    epcData.hotWaterCurrEff],
                  ] as [string, string, string, string][]).filter(([, desc]) => !!desc).map(([label, desc, envEff, currEff], i) => {
                    const ec = effColors[currEff] || effColors['N/A'];
                    const ee = effColors[envEff] || effColors['N/A'];
                    return (
                      <View key={label} style={[styles.fabricRow, i > 0 && styles.componentRowBorder]}>
                        <Text style={styles.fabricLabel}>{label}</Text>
                        <Text style={styles.fabricDesc}>{desc}</Text>
                        <View style={styles.fabricEffRow}>
                          <View style={styles.fabricEffCol}>
                            <Text style={styles.effSubLabel}>Env. Eff.</Text>
                            <View style={[styles.effBadge, { backgroundColor: ee.bg }]}>
                              <Text style={[styles.effBadgeText, { color: ee.color }]}>{envEff}</Text>
                            </View>
                          </View>
                          <View style={styles.fabricEffCol}>
                            <Text style={styles.effSubLabel}>Curr. Eff.</Text>
                            <View style={[styles.effBadge, { backgroundColor: ec.bg }]}>
                              <Text style={[styles.effBadgeText, { color: ec.color }]}>{currEff}</Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                  <View style={[styles.dataGrid, { marginTop: 12, borderTopWidth: 1, borderTopColor: COLORS.GRAY100, paddingTop: 12 }]}>
                    {([
                      ['Secondary Heat',      epcData.secondaryHeat],
                      ['Solar Water Heating', epcData.solarWaterHeating],
                      ['Main Fuel Type',      epcData.mainFuelType],
                      ['Mains Gas',           epcData.mainsGasConnected],
                      ['Secondary Fuel',      epcData.secondaryFuelType],
                      ['Mech. Ventilation',   epcData.mechanicalVentilation],
                    ] as [string, string][]).filter(([, v]) => !!v && v !== 'N/A').map(([label, val]) => (
                      <View key={label} style={styles.dataCell}>
                        <Text style={styles.dataCellLabel}>{label}</Text>
                        <Text style={styles.dataCellValue}>{val}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              )}

              {/* Section: Renewables & Low Carbon */}
              <Card style={styles.detailCard}>
                <Text style={styles.detailTitle}>Renewables & Low Carbon</Text>
                <View style={styles.dataGrid}>
                  {([
                    ['Solar PV Installed',  epcData.solarPvInstalled],
                    ['PV Supply (%)',       epcData.pvSupply],
                    ['PV System Size (kWp)',epcData.pvSystemSize],
                    ['PV Roof Orientation', epcData.pvRoofOrientation],
                    ['PV Pitch (°)',        epcData.pvPitch],
                    ['Wind Turbine',        epcData.windTurbine],
                    ['Wind Turbine Count',  epcData.windTurbineCount],
                    ['ASHP Installed',      epcData.ashpInstalled],
                    ['ASHP System Type',    epcData.ashpSystemType],
                    ['GSHP Installed',      epcData.gshpInstalled],
                    ['GSHP System Type',    epcData.gshpSystemType],
                    ['Battery Storage',     epcData.batteryStorage],
                    ['Battery Capacity (kWh)', epcData.batteryCapacity],
                    ['Biomass Boiler',      epcData.biomassBoiler],
                    ['Community Heat Net.', epcData.communityHeatNetwork],
                    ['Micro CHP',           epcData.microChp],
                    ['MVHR Present',        epcData.mvhrPresent],
                    ['MVHR Efficiency (%)', epcData.mvhrEfficiency],
                    ['Low/Zero Carbon Fuel',epcData.lowZeroCarbonFuel],
                    ['RHI Eligible',        epcData.rhiEligible],
                    ['RHI Scheme',          epcData.rhiScheme],
                  ] as [string, string][]).filter(([, v]) => !!v && v !== 'N/A').map(([label, val]) => (
                    <View key={label} style={styles.dataCell}>
                      <Text style={styles.dataCellLabel}>{label}</Text>
                      <Text style={styles.dataCellValue}>{val}</Text>
                    </View>
                  ))}
                </View>
              </Card>

              {/* Section: Lighting & Energy Costs */}
              <Card style={styles.detailCard}>
                <Text style={styles.detailTitle}>Lighting & Energy Costs</Text>
                {epcData.lighting ? (
                  <View style={[styles.fabricRow, { marginBottom: 12 }]}>
                    <Text style={styles.fabricLabel}>Lighting</Text>
                    <Text style={styles.fabricDesc}>{epcData.lighting}</Text>
                    <View style={styles.fabricEffRow}>
                      <View style={styles.fabricEffCol}>
                        <Text style={styles.effSubLabel}>Env. Eff.</Text>
                        <View style={[styles.effBadge, { backgroundColor: (effColors[epcData.lightingEnvEff] || effColors['N/A']).bg }]}>
                          <Text style={[styles.effBadgeText, { color: (effColors[epcData.lightingEnvEff] || effColors['N/A']).color }]}>{epcData.lightingEnvEff}</Text>
                        </View>
                      </View>
                      <View style={styles.fabricEffCol}>
                        <Text style={styles.effSubLabel}>Curr. Eff.</Text>
                        <View style={[styles.effBadge, { backgroundColor: (effColors[epcData.lightingCurrEff] || effColors['N/A']).bg }]}>
                          <Text style={[styles.effBadgeText, { color: (effColors[epcData.lightingCurrEff] || effColors['N/A']).color }]}>{epcData.lightingCurrEff}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                ) : null}
                <View style={styles.dataGrid}>
                  {([
                    ['Energy Cost Current',   epcData.energyCostCurrent !== '0' ? `£${epcData.energyCostCurrent}` : ''],
                    ['Energy Cost Potential', epcData.energyCostPotential !== '0' ? `£${epcData.energyCostPotential}` : ''],
                    ['Heating Cost',          +epcData.heatingCost > 0 ? `£${epcData.heatingCost}` : ''],
                    ['Hot Water Cost',        +epcData.hotWaterCost > 0 ? `£${epcData.hotWaterCost}` : ''],
                    ['Lighting Cost',         +epcData.lightingCost > 0 ? `£${epcData.lightingCost}` : ''],
                    ['Primary Energy (kWh/m²)', epcData.primaryEnergy],
                    ['Primary Energy Potential', epcData.primaryEnergyPotential],
                    ['CO₂ Current (t/yr)',    epcData.co2],
                    ['CO₂ Potential (t/yr)',  epcData.co2Potential],
                  ] as [string, string][]).filter(([, v]) => !!v).map(([label, val]) => (
                    <View key={label} style={styles.dataCell}>
                      <Text style={styles.dataCellLabel}>{label}</Text>
                      <Text style={styles.dataCellValue}>{val}</Text>
                    </View>
                  ))}
                </View>
              </Card>
            </>
          ) : (
            <Card style={styles.noEpcCard}>
              <Text style={styles.noEpcTitle}>No EPC Data Found</Text>
              <Text style={styles.noEpcBody}>
                No EPC record was found for this property. You can still select improvements on the next screen.
              </Text>
            </Card>
          )}

          <Button onPress={() => setStep(3)} full size="lg">
            Continue to Improvements <Icons.chevr color={COLORS.NAVY} size={13} />
          </Button>

        </ScrollView>
      </SafeAreaView>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // STEP 0 — Client details + Property search
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <SafeAreaView style={styles.container} edges={[]}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <ProgressBar step={0} />

          {/* Client details */}
          <Card style={styles.searchCard}>
            <Text style={styles.searchSectionTitle}>Client Details</Text>
            <Text style={styles.searchSubtitle}>These are needed to send the free energy report — you can fill them in before generating</Text>
            <Input value={clientName} onChangeText={setClientName} placeholder="Client Full Name" style={styles.searchInput} />
            <Input value={clientPhone} onChangeText={setClientPhone} placeholder="Client Phone Number" type="phone-pad" style={styles.searchInput} />
            <Input value={clientEmail} onChangeText={setClientEmail} placeholder="Client Email Address" type="email-address" autoCapitalize="none" style={styles.searchInput} />
          </Card>

          {/* Property search */}
          <Card style={styles.searchCard}>
            <Text style={styles.searchSectionTitle}>Property Search</Text>
            {!manualMode ? (
              <>
                <Text style={styles.searchSubtitle}>Enter a postcode to search the EPC register</Text>
                <Input
                  value={postcode}
                  onChangeText={setPostcode}
                  placeholder="e.g. LS15 8LB"
                  autoCapitalize="characters"
                  style={styles.searchInput}
                />
                <TouchableOpacity onPress={() => setManualMode(true)} style={styles.manualLink}>
                  <Icons.edit color={COLORS.LIME} size={13} />
                  <Text style={styles.manualLinkText}>Property not found? Enter address manually</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={styles.searchSubtitle}>Enter the property address manually</Text>
                <Input value={manualAddr1} onChangeText={setManualAddr1} placeholder="Address Line 1" style={styles.searchInput} />
                <Input value={manualAddr2} onChangeText={setManualAddr2} placeholder="Address Line 2 (optional)" style={styles.searchInput} />
                <Input value={manualTown} onChangeText={setManualTown} placeholder="Town / City" style={styles.searchInput} />
                <Input value={manualPostcode} onChangeText={setManualPostcode} placeholder="Postcode" autoCapitalize="characters" style={styles.searchInput} />
                <TouchableOpacity onPress={() => setManualMode(false)} style={styles.manualLink}>
                  <Icons.search color={COLORS.LIME} size={13} />
                  <Text style={styles.manualLinkText}>Search EPC register by postcode instead</Text>
                </TouchableOpacity>
              </>
            )}
          </Card>

          <Button onPress={handleSearch} full>
            <Icons.search color={COLORS.NAVY} size={14} />{' '}
            {manualMode ? 'Continue to Improvements' : 'Search EPC Register'}
          </Button>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

// ── Progress bar styles ─────────────────────────────────────────────────────
const ps = StyleSheet.create({
  bar: { marginBottom: 16, marginHorizontal: 4, position: 'relative' },
  track: { position: 'absolute', left: '10%', right: '10%', top: 13, height: 2, backgroundColor: '#1e2d72', borderRadius: 1 },
  trackFill: { height: 2, backgroundColor: COLORS.LIME, borderRadius: 1 },
  stepsRow: { flexDirection: 'row' },
  step: { alignItems: 'center', gap: 4, flex: 1 },
  dot: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#1e2d72', justifyContent: 'center', alignItems: 'center' },
  dotActive: { backgroundColor: COLORS.LIME },
  dotDone: { backgroundColor: COLORS.LIME },
  dotText: { fontSize: 12, fontWeight: '800', color: '#5a7a9a' },
  label: { fontSize: 9, color: '#5a7a9a', textAlign: 'center', fontWeight: '600', lineHeight: 12 },
  labelActive: { color: COLORS.LIME },
});

// ── Preview styles ───────────────────────────────────────────────────────────
const previewStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.WHITE, borderBottomWidth: 1, borderBottomColor: COLORS.GRAY200 },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.GRAY900 },
  closeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  closeBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.NAVY },
  topSendBtn: { backgroundColor: COLORS.LIME, padding: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  topSendBtnText: { fontSize: 14, fontWeight: '900', color: COLORS.NAVY },
  footer: { flexDirection: 'row', gap: 8, padding: 16, backgroundColor: COLORS.WHITE, borderTopWidth: 1, borderTopColor: COLORS.GRAY200 },
  editBtn: { flex: 0.5 },
  downloadBtn: { flex: 0.7 },
  sendBtn: { flex: 2 },
});

// ── Main styles ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 32 },
  backBtn: { alignSelf: 'flex-start', marginBottom: 4 },

  // Loading
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, gap: 8 },
  loadingTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE, textAlign: 'center' },
  loadingText: { fontSize: 13, color: '#8ba3bc', textAlign: 'center', lineHeight: 20 },

  // Address picker
  pickerHeader: { padding: 18, gap: 4 },
  pickerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.WHITE },
  pickerSubtitle: { fontSize: 13, color: '#8ba3bc' },
  addressCard: { padding: 14 },
  addressCardInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  addressCardText: { flex: 1, gap: 2 },
  addressCardAddr: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, lineHeight: 18 },
  addressCardMeta: { fontSize: 11, color: '#5a7a9a' },
  ratingBadge: { width: 30, height: 30, borderRadius: 7, justifyContent: 'center', alignItems: 'center' },
  ratingBadgeText: { color: COLORS.WHITE, fontWeight: '900', fontSize: 13 },

  // Step 0 — search
  searchCard: { padding: 18, gap: 12 },
  searchSectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.WHITE },
  searchSubtitle: { fontSize: 13, color: '#8ba3bc', lineHeight: 19 },
  searchInput: { marginTop: 0 },
  manualLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  manualLinkText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },

  // Step 2 — EPC cards
  epcCard: { padding: 18, gap: 14 },
  epcHeader: { gap: 3 },
  epcAddress: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, lineHeight: 22 },
  epcDetails: { fontSize: 12, color: '#5a7a9a' },
  epcRatings: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  epcRatingLabel: { fontSize: 10, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', marginBottom: 6 },
  epcArrow: { fontSize: 22, color: '#5a7a9a', fontWeight: '300' },

  detailCard: { padding: 18, gap: 12 },
  detailTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  costCompare: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  costSide: { gap: 3 },
  costSideLabel: { fontSize: 11, color: '#5a7a9a', fontWeight: '600' },
  costSideValue: { fontSize: 22, fontWeight: '900', color: COLORS.WHITE },
  costSideUnit: { fontSize: 13, fontWeight: '600' },
  co2Text: { fontSize: 12, color: '#8ba3bc' },
  costArrowText: { fontSize: 20, color: '#5a7a9a' },
  costBreakdownRow: { flexDirection: 'row', gap: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 10 },
  costBreakdownItem: { gap: 2 },
  costBreakdownLabel: { fontSize: 10, color: '#5a7a9a', fontWeight: '700', textTransform: 'uppercase' },
  costBreakdownValue: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  componentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  componentRowBorder: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  componentLabel: { fontSize: 12, fontWeight: '700', color: COLORS.WHITE },
  componentDesc: { fontSize: 11, color: '#8ba3bc', lineHeight: 16, marginTop: 1 },
  effBadge: { paddingVertical: 3, paddingHorizontal: 8, borderRadius: 6 },
  effBadgeText: { fontSize: 10, fontWeight: '700' },

  // Data grid (2-column label/value)
  dataGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 0 },
  dataCell: { width: '50%', paddingVertical: 7, paddingRight: 8 },
  dataCellLabel: { fontSize: 9, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.4 },
  dataCellValue: { fontSize: 12, fontWeight: '600', color: COLORS.WHITE, marginTop: 2 },

  // Fabric rows (label + desc + dual eff badges)
  fabricRow: { paddingVertical: 10 },
  fabricLabel: { fontSize: 10, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  fabricDesc: { fontSize: 12, fontWeight: '600', color: COLORS.WHITE, marginBottom: 6 },
  fabricEffRow: { flexDirection: 'row', gap: 8 },
  fabricEffCol: { gap: 3 },
  effSubLabel: { fontSize: 8, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.3 },

  // No EPC data
  noEpcCard: { padding: 18, gap: 8, backgroundColor: '#fffbeb', borderWidth: 1, borderColor: '#fcd34d' },
  noEpcTitle: { fontSize: 15, fontWeight: '800', color: '#92400e' },
  noEpcBody: { fontSize: 13, color: '#78350f', lineHeight: 19 },

  // Measures
  improvementsTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  measuresTitle: { fontSize: 17, fontWeight: '900', color: COLORS.WHITE, marginTop: 4 },
  selectAllBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1.5, borderColor: `${COLORS.LIME}55`, backgroundColor: 'transparent' },
  selectAllBtnText: { fontSize: 12, fontWeight: '800', color: COLORS.LIME },
  measuresSubtitle: { fontSize: 12, color: '#8ba3bc', lineHeight: 18, marginTop: -4 },
  measuresLegend: { fontSize: 11, color: '#5a7a9a', fontWeight: '600' },

  measureCard: { padding: 16, gap: 12, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  measureCardSelected: { borderColor: COLORS.LIME, backgroundColor: `${COLORS.LIME}15` },
  measureHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  measureCheckbox: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  measureCheckboxSelected: { backgroundColor: COLORS.LIME, borderColor: COLORS.LIME },
  measureIcon: { fontSize: 22, minWidth: 28 },
  measureInfo: { flex: 1, gap: 2 },
  measureName: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE, lineHeight: 18 },
  grantTag: { fontSize: 10, color: COLORS.LIME, fontWeight: '700' },
  busVoucherTag: { backgroundColor: 'rgba(227,254,0,0.12)', borderRadius: 6, borderWidth: 1, borderColor: `${COLORS.LIME}44`, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', marginTop: 2 },
  busVoucherTagText: { fontSize: 10, color: COLORS.LIME, fontWeight: '800' },
  bigSendBtn: { backgroundColor: COLORS.LIME, borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  bigSendBtnText: { fontSize: 15, fontWeight: '900', color: COLORS.NAVY, textAlign: 'center', flex: 1 },
  confirmCard: { padding: 20, gap: 12 },
  confirmTitle: { fontSize: 18, fontWeight: '900', color: COLORS.WHITE },
  confirmSubtitle: { fontSize: 13, color: '#8ba3bc', lineHeight: 20 },
  confirmAddress: { fontSize: 12, color: '#5a7a9a', fontWeight: '600' },
  confirmDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.1)' },
  confirmMeasuresLabel: { fontSize: 12, fontWeight: '800', color: COLORS.WHITE, textTransform: 'uppercase', letterSpacing: 0.4 },
  confirmMeasureRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  confirmMeasureIcon: { fontSize: 18, minWidth: 24 },
  confirmMeasureName: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.WHITE },
  confirmMeasureSaving: { fontSize: 13, fontWeight: '800', color: COLORS.LIME },
  confirmTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 10, marginTop: 4 },
  confirmTotalLabel: { fontSize: 13, fontWeight: '700', color: '#8ba3bc' },
  confirmTotalValue: { fontSize: 18, fontWeight: '900', color: COLORS.LIME },
  previewLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingVertical: 4 },
  previewLinkText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600', textDecorationLine: 'underline' },
  iconBtn: { padding: 4 },
  iconBtnActive: { backgroundColor: `${COLORS.LIME}33`, borderRadius: 6 },
  measureStatLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  epcBadge: { backgroundColor: '#0891b2', borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  epcBadgeText: { fontSize: 8, fontWeight: '800', color: COLORS.WHITE, letterSpacing: 0.3 },
  checkbox: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)', justifyContent: 'center', alignItems: 'center',
  },
  checkboxSelected: { backgroundColor: COLORS.LIME, borderColor: COLORS.LIME },

  measureStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  measureStatLabel: { fontSize: 9, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.4 },
  measureStatValue: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE, marginTop: 1 },
  measureDesc: { fontSize: 13, color: '#8ba3bc', lineHeight: 20 },
  measureImproveasyNote: { fontSize: 11, fontWeight: '600', color: COLORS.LIME, fontStyle: 'italic' },
  discountCodeBox: { width: '100%', backgroundColor: COLORS.LIME, borderRadius: 12, padding: 16, gap: 6, alignItems: 'center' },
  discountCodeLabel: { fontSize: 10, fontWeight: '700', color: COLORS.NAVY, textTransform: 'uppercase', letterSpacing: 0.5 },
  discountCodeValue: { fontSize: 32, fontWeight: '900', color: COLORS.NAVY, letterSpacing: 4 },
  discountCodeNote: { fontSize: 12, color: COLORS.NAVY, textAlign: 'center', lineHeight: 18, opacity: 0.8 },

  editForm: { gap: 10, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: `${COLORS.LIME}22` },
  editLabel: { fontSize: 11, fontWeight: '700', color: '#8ba3bc' },
  editRow: { flexDirection: 'row', gap: 10 },
  editFieldLabel: { fontSize: 10, fontWeight: '700', color: '#8ba3bc', marginBottom: 4 },
  editInput: {
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 8,
    padding: 9, fontSize: 14, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)',
  },
  editActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },

  generateSection: { gap: 8, marginTop: 4 },
  totalSaving: { textAlign: 'center', fontSize: 15, fontWeight: '800', color: COLORS.LIME },

  // Info modal
  infoModalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  infoModalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.WHITE, flex: 1, marginRight: 12 },
  infoModalEmoji: { fontSize: 48, textAlign: 'center' },
  infoModalBody: { fontSize: 15, color: '#8ba3bc', lineHeight: 24 },
  infoGrantBox: { backgroundColor: '#faf5ff', borderRadius: 12, padding: 14, gap: 6, borderWidth: 1, borderColor: '#e9d5ff' },
  infoGrantTitle: { fontSize: 13, fontWeight: '800', color: '#7c3aed' },
  infoGrantBody: { fontSize: 12, color: '#6d28d9', lineHeight: 18 },
  infoGrantBoxBUS: { backgroundColor: '#fef3c7', borderRadius: 12, padding: 14, gap: 6, borderWidth: 1, borderColor: '#f59e0b' },
  infoGrantTitleBUS: { fontSize: 13, fontWeight: '800', color: '#92400e' },
  infoGrantBodyBUS: { fontSize: 12, color: '#78350f', lineHeight: 18 },

  // Step 3 — report + booking options
  bookingDetailCard: { width: '100%', borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.LIME}22`, overflow: 'hidden' },
  bookingDetailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: `${COLORS.WHITE}08` },
  bookingDetailLabel: { fontSize: 12, color: '#5a7a9a', fontWeight: '600' },
  bookingDetailValue: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE, textAlign: 'right', flex: 1, marginLeft: 12 },
  successCard: { padding: 22, gap: 14, alignItems: 'center' },
  successIcon: { marginBottom: 4 },
  successTitle: { fontSize: 22, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  successText: { fontSize: 14, color: '#8ba3bc', textAlign: 'center', lineHeight: 22 },
  successSummary: { padding: 14, gap: 6, backgroundColor: 'rgba(255,255,255,0.05)', width: '100%', borderRadius: 10, borderWidth: 1, borderColor: `${COLORS.LIME}22` },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 12, color: '#5a7a9a', fontWeight: '600' },
  summaryValue: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },

  bookingOptionEmoji: { fontSize: 26 },
  bookingOptionText: { flex: 1, gap: 4 },
  bookingCardInner: { flex: 1, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },

  // Card 1 — Lime (brand primary, matches Register Property button)
  bookingCard1: { backgroundColor: COLORS.LIME, borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: `${COLORS.NAVY}18` },
  bookingIconWrap1: { width: 48, height: 48, borderRadius: 12, backgroundColor: `${COLORS.NAVY}15`, alignItems: 'center', justifyContent: 'center' },
  bookingTitle1: { fontSize: 14, fontWeight: '800', color: COLORS.NAVY, lineHeight: 20 },
  bookingBody1: { fontSize: 12, color: `${COLORS.NAVY}bb`, lineHeight: 18 },

  // Card 2 — Green (grants / money)
  bookingCard2: { backgroundColor: `${COLORS.LIME}15`, borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: `${COLORS.LIME}40` },
  bookingIconWrap2: { width: 48, height: 48, borderRadius: 12, backgroundColor: `${COLORS.LIME}20`, alignItems: 'center', justifyContent: 'center' },
  bookingTitle2: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE, lineHeight: 20 },
  bookingBody2: { fontSize: 12, color: `${COLORS.WHITE}99`, lineHeight: 18 },

  // Card 3 — Teal (survey / inspection)
  bookingCard3: { backgroundColor: '#ecfeff', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#a5f3fc' },
  bookingIconWrap3: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#cffafe', alignItems: 'center', justifyContent: 'center' },
  bookingTitle3: { fontSize: 14, fontWeight: '800', color: '#164e63', lineHeight: 20 },
  bookingBody3: { fontSize: 12, color: '#155e75', lineHeight: 18 },

  // Step 4 — booking
  bookCard: { padding: 22, gap: 16 },
  bookEmojiWrap: { alignItems: 'center' },
  bookTitle: { fontSize: 20, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  bookSubtitle: { fontSize: 13, color: '#8ba3bc', textAlign: 'center', lineHeight: 20 },
  bookDiscountBanner: { backgroundColor: COLORS.LIME, borderRadius: 10, padding: 12 },
  bookDiscountText: { fontSize: 13, color: COLORS.NAVY, lineHeight: 20, textAlign: 'center' },
  bookSectionLabel: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE, marginTop: 4 },
  bookCalendarHint: { fontSize: 11, color: '#5a7a9a', marginTop: -8, marginBottom: 2 },
  calendarWrap: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  calArrow: { fontSize: 22, color: COLORS.LIME, paddingHorizontal: 6 },
  noSlotsCard: { alignItems: 'center', gap: 8, paddingVertical: 16 },
  noSlotsEmoji: { fontSize: 36 },
  noSlotsTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE, textAlign: 'center' },
  noSlotsBody: { fontSize: 13, color: '#8ba3bc', textAlign: 'center', lineHeight: 20 },
  discountBanner: { backgroundColor: COLORS.LIME, borderRadius: 12, padding: 14, marginBottom: 4 },
  discountBannerText: { fontSize: 13, color: COLORS.NAVY, lineHeight: 20, textAlign: 'center' },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotBtn: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.15)' },
  slotBtnActive: { backgroundColor: COLORS.LIME, borderColor: COLORS.LIME },
  slotBtnText: { fontSize: 13, fontWeight: '700', color: '#8ba3bc' },
  slotBtnTextActive: { color: COLORS.NAVY },
  noSlots: { fontSize: 13, color: '#5a7a9a', fontStyle: 'italic' },
  bookActions: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  discountInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  discountInput: { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, fontSize: 15, fontWeight: '700', color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)', letterSpacing: 2 },
  discountApplyBtn: { paddingVertical: 11, paddingHorizontal: 18, backgroundColor: COLORS.NAVY, borderRadius: 10 },
  discountApplyText: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  discountAppliedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: `${COLORS.LIME}20`, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  discountAppliedText: { fontSize: 13, fontWeight: '700', color: COLORS.LIME },
  discountInvalidText: { fontSize: 12, color: '#dc2626', fontWeight: '600' },
  discountActiveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, padding: 12, width: '100%' },
  discountActiveText: { flex: 1, fontSize: 13, color: COLORS.WHITE, lineHeight: 18 },

  // Generating animation screen
  generatingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 },
  generatingCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#172469', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: COLORS.LIME },
  generatingTitle: { fontSize: 20, fontWeight: '800', color: COLORS.WHITE, textAlign: 'center', lineHeight: 28 },
  generatingSubtitle: { fontSize: 14, color: '#8ba3bc', textAlign: 'center', lineHeight: 22 },
  generatingNote: { fontSize: 12, color: '#5a7a9a', textAlign: 'center', marginTop: 8, lineHeight: 18 },

  // Grant flagged / fee info boxes (booking step)
  grantFlaggedBox: { backgroundColor: '#0f2010', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#2a5a1a' },
  grantFlaggedTitle: { fontSize: 14, fontWeight: '700', color: '#c8f000', marginBottom: 4 },
  grantFlaggedBody: { fontSize: 13, color: '#7aaa4a', lineHeight: 20 },

  feeInfoBox: { backgroundColor: '#0c2040', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#1a3a60' },
  feeInfoTitle: { fontSize: 14, fontWeight: '700', color: '#7ab8f5', marginBottom: 4 },
  feeInfoBody: { fontSize: 13, color: '#5a88b5', lineHeight: 20 },

  // Referrer mandatory block
  referrerMandatoryBox: { backgroundColor: '#1a2d10', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 2, borderColor: '#c8f000' },
  referrerLabel: { fontSize: 11, fontWeight: '700', color: '#c8f000', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  referrerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  referrerCodeDisplay: { flex: 1, backgroundColor: '#0d1b2e', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: '#2a4a1a' },
  referrerCodeText: { fontSize: 18, fontWeight: '900', color: '#c8f000', letterSpacing: 3 },
  applyBtn: { paddingVertical: 10, paddingHorizontal: 16, backgroundColor: '#c8f000', borderRadius: 8 },
  applyBtnText: { fontSize: 13, fontWeight: '800', color: '#0a1520' },
  appliedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: `${COLORS.LIME}15`, borderRadius: 8, borderWidth: 1, borderColor: COLORS.LIME },
  appliedText: { fontSize: 13, fontWeight: '700', color: COLORS.LIME },
  referrerAppliedNote: { fontSize: 12, color: '#7aaa4a', marginTop: 8 },

  // Consent checkbox
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, backgroundColor: '#172469', borderRadius: 12, marginBottom: 12 },
  consentBox: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: '#5a7a9a', justifyContent: 'center', alignItems: 'center', flexShrink: 0, marginTop: 1 },
  consentBoxChecked: { backgroundColor: '#c8f000', borderColor: '#c8f000' },
  consentText: { flex: 1, fontSize: 13, color: '#c5d8e8', lineHeight: 20 },

  // Confirm step extras
  confirmDescText: { fontSize: 13, color: '#8ba3bc', lineHeight: 20, textAlign: 'center', paddingHorizontal: 4 },
  emailDisplayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  editEmailBtn: { paddingVertical: 3, paddingHorizontal: 10, backgroundColor: COLORS.GRAY100, borderRadius: 6, borderWidth: 1, borderColor: COLORS.GRAY200 },
  editEmailBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.NAVY },
  editEmailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editEmailInput: { flex: 1, borderWidth: 1.5, borderColor: COLORS.NAVY, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, fontSize: 14, color: COLORS.GRAY900, backgroundColor: COLORS.WHITE },
  editEmailSaveBtn: { paddingVertical: 8, paddingHorizontal: 14, backgroundColor: COLORS.NAVY, borderRadius: 8 },
  editEmailSaveBtnText: { fontSize: 13, fontWeight: '800', color: COLORS.WHITE },
  editEmailCancelBtn: { paddingVertical: 8, paddingHorizontal: 10 },
  editEmailCancelBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.GRAY400 },
});
