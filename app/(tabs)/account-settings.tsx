import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, Alert, Image, ActivityIndicator, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { COLORS } from '../../src/constants';

const TRADE_ROLES = ['DEA', 'Assessor', 'Lead Gen', 'Estate Agent', 'Plumber', 'Electrician', 'Builder', 'Other'];
import { Card, Button } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';

function BankSectionTitle() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ fontSize: 15, fontWeight: '800', color: COLORS.WHITE }}>Bank Account Details</Text>
      <Icons.shield color={COLORS.LIME} size={14} />
    </View>
  );
}
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/services/supabase';

function Section({ title, customTitle, children }: { title: string; customTitle?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      {customTitle ? customTitle : <Text style={styles.sectionTitle}>{title}</Text>}
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

function Field({
  label, value, onChangeText, placeholder, keyboard, secure, autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboard?: 'default' | 'email-address' | 'phone-pad' | 'numeric';
  secure?: boolean;
  autoCapitalize?: 'none' | 'words';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || label}
        placeholderTextColor={`${COLORS.WHITE}44`}
        keyboardType={keyboard || 'default'}
        secureTextEntry={secure}
        autoCapitalize={autoCapitalize || 'words'}
        style={styles.fieldInput}
      />
    </View>
  );
}

export default function AccountSettingsScreen() {
  const { user, profile, session, refreshProfile, signOut } = useAuth();

  const [name, setName] = useState(profile?.name || '');
  const [business, setBusiness] = useState(profile?.business || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [tradeRole, setTradeRole] = useState(profile?.trade_role || '');
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [logoVisible, setLogoVisible] = useState<boolean>(profile?.show_logo_on_report ?? true);
  const [savingLogoVisible, setSavingLogoVisible] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [bankName, setBankName] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [sortCode, setSortCode] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [savingBank, setSavingBank] = useState(false);

  const handleSortCodeChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 6);
    if (digits.length <= 2) setSortCode(digits);
    else if (digits.length <= 4) setSortCode(`${digits.slice(0, 2)}-${digits.slice(2)}`);
    else setSortCode(`${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`);
  };

  const handleAccountNumberChange = (text: string) => {
    setAccountNumber(text.replace(/\D/g, '').slice(0, 8));
  };

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [logoUri, setLogoUri] = useState<string | null>(profile?.logo_url || null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    if (profile?.logo_url) setLogoUri(profile.logo_url);
  }, [profile?.logo_url]);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!session?.user) return;
    supabase
      .from('bank_details')
      .select('*')
      .eq('user_id', session.user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setBankName(data.bank_name);
          setBankHolder(data.account_holder);
          setSortCode(data.sort_code);
          setAccountNumber(data.account_number);
        }
      });
  }, [session?.user?.id]);

  const handleSaveProfile = async () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert('Required', 'Name and email are required.');
      return;
    }
    if (!session?.user) return;
    setSavingProfile(true);
    const newTradeRole = tradeRole.trim() || null;
    const roleChanged = newTradeRole !== (profile?.trade_role ?? null);
    const { error } = await supabase
      .from('profiles')
      .update({ name: name.trim(), business: business.trim(), phone: phone.trim(), trade_role: newTradeRole })
      .eq('id', session.user.id);
    if (!error && roleChanged && newTradeRole) {
      await supabase.from('activity_logs').insert({
        user_email: email.trim(),
        action: 'Role Updated',
        detail: `${name.trim()} changed their trade role to: ${newTradeRole}`,
        level: 'info',
      });
    }
    setSavingProfile(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('Saved', 'Profile details updated successfully.');
    }
  };

  const handleSaveBank = async () => {
    if (!bankName.trim() || !bankHolder.trim() || !sortCode.trim() || !accountNumber.trim()) {
      Alert.alert('Required', 'Please fill in all bank account fields.');
      return;
    }
    if (!/^\d{6}$/.test(sortCode.replace(/-/g, ''))) {
      Alert.alert('Invalid', 'Sort code must be 6 digits (e.g. 01-02-03).');
      return;
    }
    if (!/^\d{8}$/.test(accountNumber)) {
      Alert.alert('Invalid', 'Account number must be 8 digits.');
      return;
    }
    if (!session?.user) return;
    setSavingBank(true);
    const { error } = await supabase
      .from('bank_details')
      .upsert({
        user_id: session.user.id,
        bank_name: bankName.trim(),
        account_holder: bankHolder.trim(),
        sort_code: sortCode.trim(),
        account_number: accountNumber.trim(),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
    setSavingBank(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      Alert.alert('Saved', 'Bank details saved securely.');
    }
  };

  const handleChangePassword = async () => {
    if (!currentPwd || !newPwd || !confirmPwd) {
      Alert.alert('Required', 'Please fill in all password fields.');
      return;
    }
    if (newPwd.length < 8) {
      Alert.alert('Too Short', 'New password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      Alert.alert('Mismatch', 'New passwords do not match.');
      return;
    }
    setSavingPwd(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    setSavingPwd(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
      Alert.alert('Updated', 'Password changed successfully.');
    }
  };

  const handleUploadLogo = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow access to your photo library to upload a logo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'Images' as any,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets.length || !session?.user) return;

    const asset = result.assets[0];
    setUploadingLogo(true);

    const ext = (asset.uri.split('.').pop() ?? 'jpg').toLowerCase().replace(/\?.*$/, '');
    const filePath = `${session.user.id}/logo.${ext}`;

    let fileData: Uint8Array;
    try {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' as any });
      const binaryString = atob(base64);
      fileData = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        fileData[i] = binaryString.charCodeAt(i);
      }
    } catch (e) {
      setUploadingLogo(false);
      Alert.alert('Upload Failed', 'Could not read the image file.');
      return;
    }

    const { error: uploadError } = await supabase.storage
      .from('logos')
      .upload(filePath, fileData, { upsert: true, contentType: `image/${ext}` });

    if (uploadError) {
      setUploadingLogo(false);
      Alert.alert('Upload Failed', uploadError.message);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from('logos').getPublicUrl(filePath);
    const urlWithBust = `${publicUrl}?t=${Date.now()}`;

    await supabase.from('profiles').update({ logo_url: publicUrl }).eq('id', session.user.id);
    setLogoUri(urlWithBust);
    await refreshProfile();
    setUploadingLogo(false);
    Alert.alert('Logo Updated', 'Your logo has been uploaded and saved.');
  };

  const handleLogoVisibleToggle = async (val: boolean) => {
    if (!session?.user) return;
    setSavingLogoVisible(true);
    setLogoVisible(val);
    await supabase.from('profiles').update({ show_logo_on_report: val }).eq('id', session.user.id);
    await refreshProfile();
    setSavingLogoVisible(false);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Permanently delete your account? All your data, jobs, and commissions will be removed. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: async () => {
            if (!session?.user) return;
            setDeletingAccount(true);
            const { error } = await supabase.rpc('delete_user_account', { target_user_id: session.user.id });
            setDeletingAccount(false);
            if (error) { Alert.alert('Error', error.message); return; }
            await signOut();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <Section title="Business Logo">
          <View style={styles.logoRow}>
            <TouchableOpacity onPress={handleUploadLogo} activeOpacity={0.8} style={styles.logoBox}>
              {uploadingLogo ? (
                <View style={styles.logoPlaceholder}>
                  <ActivityIndicator color={COLORS.LIME} />
                </View>
              ) : logoUri ? (
                <Image source={{ uri: logoUri }} style={styles.logoImage} />
              ) : (
                <View style={styles.logoPlaceholder}>
                  <Icons.upload color={`${COLORS.WHITE}55`} size={28} />
                  <Text style={styles.logoPlaceholderText}>Tap to upload logo</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.logoInfo}>
              <Text style={styles.logoInfoTitle}>Upload your logo</Text>
              <Text style={styles.logoInfoBody}>
                Your logo will appear on generated energy reports sent to clients.
                Use a square image for best results.
              </Text>
              <Button size="sm" variant="ghost" onPress={handleUploadLogo}>
                <Icons.upload color={COLORS.WHITE} size={12} /> Choose Image
              </Button>
            </View>
          </View>
          <View style={styles.fieldDivider} />
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Show logo on energy reports</Text>
              <Text style={styles.toggleSub}>Toggle whether your logo appears on reports sent to clients</Text>
            </View>
            {savingLogoVisible ? (
              <ActivityIndicator color={COLORS.LIME} size="small" />
            ) : (
              <TouchableOpacity
                onPress={() => handleLogoVisibleToggle(!logoVisible)}
                activeOpacity={0.7}
                style={[styles.toggle, logoVisible && styles.toggleActive]}
              >
                <View style={[styles.toggleThumb, logoVisible && styles.toggleThumbActive]} />
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.fieldDivider} />
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleLabel}>Push Notifications</Text>
              <Text style={styles.toggleSub}>Receive alerts for job updates, commission releases and messages</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[styles.toggle, styles.toggleActive]}
            >
              <View style={[styles.toggleThumb, styles.toggleThumbActive]} />
            </TouchableOpacity>
          </View>
        </Section>


        <Section title="Profile Details">
          <Field label="Full Name" value={name} onChangeText={setName} />
          <View style={styles.fieldDivider} />
          <Field label="Business / Trading Name" value={business} onChangeText={setBusiness} />
          <View style={styles.fieldDivider} />
          <Field label="Phone Number" value={phone} onChangeText={setPhone} keyboard="phone-pad" autoCapitalize="none" />
          <View style={styles.fieldDivider} />
          <Field label="Email Address" value={email} onChangeText={setEmail} keyboard="email-address" autoCapitalize="none" />
          <View style={styles.fieldDivider} />
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Role / Trade</Text>
            <TouchableOpacity
              onPress={() => setRolePickerOpen(true)}
              activeOpacity={0.7}
              style={[styles.fieldInput, styles.roleSelector]}
            >
              <Text style={[styles.roleSelectorText, !tradeRole && styles.roleSelectorPlaceholder]}>
                {tradeRole || 'Select your role'}
              </Text>
              <Icons.chevr color={`${COLORS.WHITE}66`} size={14} />
            </TouchableOpacity>
          </View>
          <View style={styles.saveRow}>
            <Button onPress={handleSaveProfile} full disabled={savingProfile}>
              {savingProfile ? 'Saving…' : 'Save Profile'}
            </Button>
          </View>
        </Section>

        <Section title="" customTitle={<BankSectionTitle />}>
          <Text style={styles.bankNote}>
            Your bank details are used for commission payments. These are securely stored and never shared.
          </Text>
          <Field label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="e.g. Barclays" />
          <View style={styles.fieldDivider} />
          <Field label="Account Holder Name" value={bankHolder} onChangeText={setBankHolder} placeholder="Full name as on account" />
          <View style={styles.fieldDivider} />
          <Field label="Sort Code" value={sortCode} onChangeText={handleSortCodeChange} placeholder="00-00-00" keyboard="numeric" autoCapitalize="none" />
          <View style={styles.fieldDivider} />
          <Field label="Account Number" value={accountNumber} onChangeText={handleAccountNumberChange} placeholder="8 digits" keyboard="numeric" autoCapitalize="none" />
          <View style={styles.saveRow}>
            <Button onPress={handleSaveBank} full disabled={savingBank}>
              {savingBank ? 'Saving…' : 'Save Bank Details'}
            </Button>
          </View>
        </Section>

        <Section title="Change Password">
          <Field label="Current Password" value={currentPwd} onChangeText={setCurrentPwd} secure autoCapitalize="none" />
          <View style={styles.fieldDivider} />
          <Field label="New Password" value={newPwd} onChangeText={setNewPwd} secure autoCapitalize="none" />
          <View style={styles.fieldDivider} />
          <Field label="Confirm New Password" value={confirmPwd} onChangeText={setConfirmPwd} secure autoCapitalize="none" />
          <View style={styles.saveRow}>
            <Button onPress={handleChangePassword} full disabled={savingPwd}>
              {savingPwd ? 'Updating…' : 'Update Password'}
            </Button>
          </View>
        </Section>

        <View style={styles.dangerZone}>
          <Text style={styles.dangerZoneTitle}>Danger Zone</Text>
          <Text style={styles.dangerZoneBody}>
            Deleting your account is permanent. All your jobs, commission history, and data will be removed immediately.
          </Text>
          <Button onPress={handleDeleteAccount} variant="danger" full disabled={deletingAccount}>
            {deletingAccount ? 'Deleting…' : 'Delete My Account'}
          </Button>
        </View>

      </ScrollView>

      <Modal visible={rolePickerOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setRolePickerOpen(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Select your role</Text>
            {TRADE_ROLES.map(role => (
              <TouchableOpacity
                key={role}
                onPress={() => { setTradeRole(role); setRolePickerOpen(false); }}
                style={[styles.roleOption, tradeRole === role && styles.roleOptionActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.roleOptionText, tradeRole === role && styles.roleOptionTextActive]}>{role}</Text>
                {tradeRole === role && <Icons.check color={COLORS.LIME} size={16} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scroll: { padding: 16, gap: 20, paddingBottom: 40 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  sectionCard: { padding: 18, gap: 0 },
  field: { gap: 6, paddingVertical: 4 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: '#8ba3bc', textTransform: 'uppercase', letterSpacing: 0.4 },
  fieldInput: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 9,
    padding: 11,
    fontSize: 14,
    color: COLORS.WHITE,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
  },
  fieldDivider: { height: 10 },
  saveRow: { marginTop: 14 },
  bankNote: { fontSize: 12, color: '#8ba3bc', lineHeight: 18, marginBottom: 12 },
  logoRow: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  logoBox: { width: 90, height: 90, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  logoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  logoPlaceholder: { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', gap: 6 },
  logoPlaceholderText: { fontSize: 10, color: `${COLORS.WHITE}55`, textAlign: 'center', fontWeight: '600' },
  logoInfo: { flex: 1, gap: 6 },
  logoInfoTitle: { fontSize: 14, fontWeight: '700', color: COLORS.WHITE },
  logoInfoBody: { fontSize: 12, color: '#8ba3bc', lineHeight: 18 },
  dangerZone: { borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)', borderRadius: 12, padding: 16, gap: 10, backgroundColor: 'rgba(239,68,68,0.08)' },
  dangerZoneTitle: { fontSize: 14, fontWeight: '800', color: '#ef4444' },
  dangerZoneBody: { fontSize: 12, color: 'rgba(239,68,68,0.7)', lineHeight: 18 },

  roleSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleSelectorText: { fontSize: 14, color: COLORS.WHITE },
  roleSelectorPlaceholder: { color: `${COLORS.WHITE}44` },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.NAVM, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 40, gap: 4 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: COLORS.WHITE, marginBottom: 12, textAlign: 'center' },
  roleOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12 },
  roleOptionActive: { backgroundColor: `${COLORS.LIME}18` },
  roleOptionText: { fontSize: 15, color: `${COLORS.WHITE}cc`, fontWeight: '500' },
  roleOptionTextActive: { color: COLORS.LIME, fontWeight: '700' },

  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  toggleSub: { fontSize: 11, color: `${COLORS.WHITE}66`, marginTop: 2 },
  toggle: { width: 46, height: 26, borderRadius: 13, backgroundColor: `${COLORS.WHITE}22`, padding: 2, justifyContent: 'center' },
  toggleActive: { backgroundColor: COLORS.LIME },
  toggleThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: COLORS.WHITE, alignSelf: 'flex-start' },
  toggleThumbActive: { alignSelf: 'flex-end' },
});
