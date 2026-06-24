import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Modal, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, MEASURES } from '../../src/constants';
import { Card, Button, Badge } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';

type Measure = {
  id: number;
  name: string;
  icon: string;
  saving: number;
  cashPrice: number;
  grantAmt: number;
  monthly: number;
  co2: number;
  commission: number;
  grant: boolean;
  grantName: string | null;
  newRating: string;
  desc: string;
  category: string;
};

// Net Price = cashPrice - grantAmt
// Payback (yrs) = netPrice / saving  (shows "–" if saving is 0)
function netPrice(m: Measure): number { return m.cashPrice - m.grantAmt; }
function paybackYears(m: Measure): string {
  const net = netPrice(m);
  if (!m.saving) return '–';
  return (net / m.saving).toFixed(1);
}

type FormState = Omit<Measure, 'id'>;

const BLANK_FORM: FormState = {
  name: '', icon: '🔧', saving: 0, cashPrice: 0, grantAmt: 0, monthly: 0,
  co2: 0, commission: 0, grant: false, grantName: null, newRating: 'C', desc: '', category: 'Other',
};

const CATEGORIES = ['Insulation', 'Heating', 'Renewables', 'Glazing', 'Controls', 'Other'];
const RATINGS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export default function AdminPricingScreen() {
  const [measures, setMeasures] = useState<Measure[]>(MEASURES as Measure[]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);

  const openAdd = () => {
    setEditId(null);
    setForm(BLANK_FORM);
    setModalOpen(true);
  };

  const openEdit = (m: Measure) => {
    setEditId(m.id);
    setForm({ ...m });
    setModalOpen(true);
  };

  const handleDelete = (id: number) => {
    Alert.alert('Delete Measure', 'Are you sure you want to delete this measure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setMeasures(prev => prev.filter(m => m.id !== id)) },
    ]);
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      Alert.alert('Required', 'Please enter a measure name.');
      return;
    }
    if (editId !== null) {
      setMeasures(prev => prev.map(m => m.id === editId ? { ...form, id: editId } : m));
    } else {
      const newId = Math.max(...measures.map(m => m.id), 0) + 1;
      setMeasures(prev => [...prev, { ...form, id: newId }]);
    }
    setModalOpen(false);
  };

  const set = (key: keyof FormState, value: string | number | boolean | null) =>
    setForm(prev => ({ ...prev, [key]: value }));

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={styles.count}>{measures.length} measures configured</Text>
          <Button size="sm" variant="navy" onPress={openAdd}>
            <Icons.plus color={COLORS.WHITE} size={12} /> Add Measure
          </Button>
        </View>

        {measures.map(m => (
          <Card key={m.id} style={styles.measureCard}>
            <View style={styles.measureHeader}>
              <Text style={styles.measureIcon}>{m.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.measureName}>{m.name}</Text>
                <Text style={styles.measureCat}>{m.category}</Text>
              </View>
              <Badge label={`→${m.newRating}`} color={COLORS.NAVY} bg={`${COLORS.NAVY}15`} />
            </View>

            <View style={styles.measureMeta}>
              {[
                { label: 'SAVING', value: `£${m.saving}/yr`, green: true },
                { label: 'COMMISSION', value: `£${m.commission}`, highlight: true },
                { label: 'CASH PRICE', value: `£${m.cashPrice}` },
                { label: 'GRANT', value: m.grantAmt > 0 ? `£${m.grantAmt}` : 'None' },
                { label: 'NET PRICE', value: `£${netPrice(m)}` },
                { label: 'MONTHLY', value: `£${m.monthly}` },
                { label: 'CO₂ SAVED', value: `${m.co2}t` },
                { label: 'PAYBACK', value: `${paybackYears(m)}yr` },
              ].map(item => (
                <View key={item.label} style={styles.metaItem}>
                  <Text style={styles.metaLabel}>{item.label}</Text>
                  <Text style={[styles.metaValue, item.green && { color: COLORS.LIME }, (item as any).highlight && { color: COLORS.LIME }]}>{item.value}</Text>
                </View>
              ))}
            </View>

            {m.desc ? <Text style={styles.measureDesc}>{m.desc}</Text> : null}

            <View style={styles.measureActions}>
              <TouchableOpacity style={styles.actionBtn} onPress={() => openEdit(m)}>
                <Icons.edit color={COLORS.NAVY} size={13} />
                <Text style={styles.actionBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.actionBtnDanger]} onPress={() => handleDelete(m.id)}>
                <Icons.trash color="#dc2626" size={13} />
                <Text style={[styles.actionBtnText, { color: '#dc2626' }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId !== null ? 'Edit Measure' : 'Add Measure'}</Text>
            <TouchableOpacity onPress={() => setModalOpen(false)}>
              <Icons.xcirc color={`${COLORS.WHITE}66`} size={24} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalScroll}>
            {([
              ['Measure Name', 'name', 'default'],
              ['Icon (emoji)', 'icon', 'default'],
              ['Description', 'desc', 'default'],
            ] as [string, keyof FormState, string][]).map(([label, key, _]) => (
              <View key={String(key)} style={styles.formGroup}>
                <Text style={styles.formLabel}>{label}</Text>
                <TextInput
                  value={String(form[key] ?? '')}
                  onChangeText={v => set(key, v)}
                  style={styles.formInput}
                  placeholderTextColor={`${COLORS.WHITE}44`}
                />
              </View>
            ))}

            {([
              ['Annual Saving (£)', 'saving'],
              ['Commission Flat Fee (£)', 'commission'],
              ['Cash Price (£)', 'cashPrice'],
              ['Grant / Voucher Amount (£)', 'grantAmt'],
              ['Monthly Finance (£)', 'monthly'],
              ['CO₂ Saving (tonnes)', 'co2'],
            ] as [string, keyof FormState][]).map(([label, key]) => (
              <View key={String(key)} style={styles.formGroup}>
                <Text style={styles.formLabel}>{label}</Text>
                <TextInput
                  value={String(form[key] ?? '')}
                  onChangeText={v => set(key, parseFloat(v) || 0)}
                  keyboardType="decimal-pad"
                  style={styles.formInput}
                />
              </View>
            ))}

            <View style={styles.formGroup}>
              <Text style={[styles.formLabel, { color: COLORS.GRAY400, textTransform: 'none', fontSize: 11 }]}>
                Net Price and Payback are calculated automatically: Net = Cash Price − Grant · Payback = Net ÷ Annual Saving
              </Text>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Category</Text>
              <View style={styles.pillRow}>
                {CATEGORIES.map(c => (
                  <TouchableOpacity key={c} onPress={() => set('category', c)}
                    style={[styles.formPill, form.category === c && styles.formPillActive]}>
                    <Text style={[styles.formPillText, form.category === c && styles.formPillTextActive]}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>New EPC Rating</Text>
              <View style={styles.pillRow}>
                {RATINGS.map(r => (
                  <TouchableOpacity key={r} onPress={() => set('newRating', r)}
                    style={[styles.formPill, form.newRating === r && styles.formPillActive]}>
                    <Text style={[styles.formPillText, form.newRating === r && styles.formPillTextActive]}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Grant Available?</Text>
              <View style={styles.pillRow}>
                {[['Yes', true], ['No', false]].map(([label, val]) => (
                  <TouchableOpacity key={String(label)} onPress={() => set('grant', val as boolean)}
                    style={[styles.formPill, form.grant === val && styles.formPillActive]}>
                    <Text style={[styles.formPillText, form.grant === val && styles.formPillTextActive]}>{String(label)}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {form.grant && (
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Grant Name</Text>
                <TextInput
                  value={form.grantName ?? ''}
                  onChangeText={v => set('grantName', v)}
                  style={styles.formInput}
                  placeholderTextColor={`${COLORS.WHITE}44`}
                  placeholder="e.g. BUS Voucher"
                />
              </View>
            )}

            <Button onPress={handleSave} full variant="navy">
              {editId !== null ? 'Save Changes' : 'Add Measure'}
            </Button>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 13, color: '#8ba3bc', fontWeight: '600' },
  measureCard: { padding: 16, gap: 12 },
  measureHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  measureIcon: { fontSize: 24 },
  measureName: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  measureCat: { fontSize: 11, color: '#5a7a9a', marginTop: 2 },
  measureMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  metaItem: {},
  metaLabel: { fontSize: 9, fontWeight: '700', color: '#5a7a9a', textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { fontSize: 12, fontWeight: '700', color: COLORS.WHITE, marginTop: 2 },
  measureDesc: { fontSize: 12, color: '#8ba3bc', lineHeight: 18 },
  measureActions: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)', paddingTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: `${COLORS.LIME}15`, borderRadius: 7, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  actionBtnDanger: { backgroundColor: 'rgba(239,68,68,0.15)', borderColor: 'rgba(239,68,68,0.3)' },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.LIME },
  // Modal
  modalContainer: { flex: 1, backgroundColor: COLORS.NAVY },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.WHITE },
  modalScroll: { padding: 20, gap: 16, paddingBottom: 40 },
  formGroup: { gap: 8 },
  formLabel: { fontSize: 12, fontWeight: '700', color: '#8ba3bc', textTransform: 'uppercase', letterSpacing: 0.4 },
  formInput: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)', borderRadius: 9, padding: 11, fontSize: 14, color: COLORS.WHITE, backgroundColor: 'rgba(255,255,255,0.07)' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  formPill: { paddingVertical: 6, paddingHorizontal: 13, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.13)' },
  formPillActive: { backgroundColor: `${COLORS.LIME}22`, borderColor: COLORS.LIME },
  formPillText: { fontSize: 12, fontWeight: '600', color: `${COLORS.WHITE}66` },
  formPillTextActive: { color: COLORS.LIME },
});
