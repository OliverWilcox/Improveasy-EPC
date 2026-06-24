import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Alert, TouchableOpacity, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Button, Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';

const TRADE_ROLES = ['DEA', 'Assessor', 'Lead Gen', 'Estate Agent', 'Plumber', 'Electrician', 'Builder', 'Other'];

const EPCBackground = () => (
  <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
    <View style={bg.wrap}>
      {[
        { r: 'A', c: '#00a651', w: 200 },
        { r: 'B', c: '#69b531', w: 240 },
        { r: 'C', c: '#c3d525', w: 280 },
        { r: 'D', c: '#ffd500', w: 320 },
        { r: 'E', c: '#fca428', w: 360 },
        { r: 'F', c: '#f15a24', w: 400 },
        { r: 'G', c: '#ed1c24', w: 440 },
      ].map(({ r, c, w }) => (
        <View key={r} style={[bg.bar, { backgroundColor: c, width: w }]}>
          <Text style={bg.letter}>{r}</Text>
        </View>
      ))}
    </View>
  </View>
);

const getStrength = (pwd: string) => {
  if (!pwd) return null;
  let score = 0;
  if (pwd.length >= 6) score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  if (score <= 1) return { label: 'Weak', color: '#ef4444', pct: '25%' };
  if (score <= 3) return { label: 'Fair', color: '#f59e0b', pct: '60%' };
  return { label: 'Strong', color: '#22c55e', pct: '100%' };
};

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [business, setBusiness] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [tradeRole, setTradeRole] = useState('');
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const strength = getStrength(password);

  const validate = () => {
    if (!firstName.trim()) { Alert.alert('Validation', 'Please enter your first name.'); return false; }
    if (!lastName.trim()) { Alert.alert('Validation', 'Please enter your last name.'); return false; }
    if (!business.trim()) { Alert.alert('Validation', 'Please enter your business or organisation name.'); return false; }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      Alert.alert('Validation', 'Please enter a valid phone number.'); return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert('Validation', 'Please enter a valid email address.'); return false;
    }
    if (!password || password.length < 6) {
      Alert.alert('Validation', 'Password must be at least 6 characters.'); return false;
    }
    return true;
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    const { error } = await signUp({
      email: email.trim(),
      password,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      business: business.trim(),
      phone: phone.trim(),
      tradeRole: tradeRole || undefined,
    });
    setLoading(false);
    if (error) { Alert.alert('Sign Up Failed', error); }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.root}>
      <View style={styles.bg}>
        <EPCBackground />
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
              <View style={styles.backCircle}>
                <Icons.arrowl color={COLORS.WHITE} size={15} />
              </View>
            </TouchableOpacity>
            <Logo size="sm" />
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subheading}>Start Earning Commission Today!</Text>
            <Text style={styles.subtitle}>
              Fill in your details below to get started. Your account will be reviewed and approved by our team. Once you are approved you will receive an Email along with a Text Message.
            </Text>

            <View style={styles.fields}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TextInput
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="First Name"
                  placeholderTextColor={`${COLORS.GRAY900}88`}
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Last Name"
                  placeholderTextColor={`${COLORS.GRAY900}88`}
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
              <TextInput
                value={business}
                onChangeText={setBusiness}
                placeholder="Business / Organisation Name"
                placeholderTextColor={`${COLORS.GRAY900}88`}
                style={styles.input}
              />
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone Number"
                placeholderTextColor={`${COLORS.GRAY900}88`}
                keyboardType="phone-pad"
                style={styles.input}
              />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email Address"
                placeholderTextColor={`${COLORS.GRAY900}88`}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />

              {/* I am a: role dropdown */}
              <TouchableOpacity
                onPress={() => setRolePickerOpen(true)}
                activeOpacity={0.85}
                style={[styles.input, styles.roleSelector]}
              >
                <Text style={[styles.roleSelectorText, !tradeRole && styles.roleSelectorPlaceholder]}>
                  {tradeRole ? `I am a: ${tradeRole}` : 'I am a: (select your role)'}
                </Text>
                <Icons.chevr color={COLORS.GRAY400} size={14} />
              </TouchableOpacity>

              <View>
                <View style={styles.pwdWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={`${COLORS.GRAY900}88`}
                    secureTextEntry={!showPwd}
                    style={[styles.input, styles.pwdInput]}
                  />
                  <TouchableOpacity onPress={() => setShowPwd(p => !p)} style={styles.eyeBtn} activeOpacity={0.7}>
                    {showPwd ? <Icons.eyeoff color={COLORS.GRAY400} size={20} /> : <Icons.eye color={COLORS.GRAY400} size={20} />}
                  </TouchableOpacity>
                </View>
                {strength && (
                  <View style={styles.strengthRow}>
                    <View style={styles.strengthTrack}>
                      <View style={[styles.strengthFill, { width: strength.pct as any, backgroundColor: strength.color }]} />
                    </View>
                    <Text style={[styles.strengthLabel, { color: strength.color }]}>{strength.label}</Text>
                  </View>
                )}
              </View>

              <Button onPress={handleRegister} full size="lg" disabled={loading}>
                {loading ? 'Creating account…' : 'Create Account'}
              </Button>
            </View>

            <View style={styles.trustRow}>
              <Text style={{ color: '#00b67a', fontSize: 16, letterSpacing: 2 }}>★★★★★</Text>
              <Text style={{ color: COLORS.WHITE, fontWeight: '700', fontSize: 13 }}>Excellent</Text>
              <Text style={{ color: '#00b67a', fontWeight: '700', fontSize: 13 }}>Trustpilot</Text>
            </View>
            <Text style={styles.supportText}>Contact Support: <Text style={styles.supportNumber}>0161 504 0204</Text></Text>
            <Text style={styles.linkText}>
              Already have an account?{' '}
              <Text style={styles.link} onPress={() => router.push('/(auth)/login')}>Sign in</Text>
            </Text>
            <Text style={styles.footer}>© 2026 Improveasy Ltd. All rights reserved.</Text>
          </ScrollView>
        </SafeAreaView>
      </View>

      {/* Role picker modal */}
      <Modal visible={rolePickerOpen} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setRolePickerOpen(false)}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>I am a:</Text>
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
    </KeyboardAvoidingView>
  );
}

const bg = StyleSheet.create({
  wrap: { position: 'absolute', top: '10%', left: -50, opacity: 0.18, transform: [{ rotate: '-8deg' }], gap: 8 },
  bar: { height: 46, borderRadius: 5, justifyContent: 'center', paddingLeft: 16 },
  letter: { color: '#fff', fontWeight: '900', fontSize: 22 },
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  bg: { flex: 1, backgroundColor: COLORS.NAVY },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  backCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${COLORS.WHITE}20`, borderWidth: 1, borderColor: `${COLORS.WHITE}30`, justifyContent: 'center', alignItems: 'center' },
  headerSpacer: { width: 40 },
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingBottom: 32, paddingTop: 16, gap: 10 },
  title: { color: COLORS.WHITE, fontSize: 38, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  subheading: { color: COLORS.LIME, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: `${COLORS.WHITE}bb`, fontSize: 14, textAlign: 'center', lineHeight: 22, marginBottom: 4 },
  fields: { width: '100%', gap: 12 },
  input: { backgroundColor: COLORS.WHITE, borderRadius: 12, padding: 16, fontSize: 15, color: COLORS.GRAY900, width: '100%' },
  roleSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleSelectorText: { fontSize: 15, color: COLORS.GRAY900 },
  roleSelectorPlaceholder: { color: `${COLORS.GRAY900}88` },
  pwdWrap: { position: 'relative' },
  pwdInput: { paddingRight: 50 },
  eyeBtn: { position: 'absolute', right: 16, top: 0, bottom: 0, justifyContent: 'center' },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingHorizontal: 2 },
  strengthTrack: { flex: 1, height: 5, backgroundColor: `${COLORS.WHITE}33`, borderRadius: 3, overflow: 'hidden' },
  strengthFill: { height: '100%', borderRadius: 3 },
  strengthLabel: { fontSize: 11, fontWeight: '700', width: 44 },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 16 },
  supportText: { color: `${COLORS.WHITE}99`, fontSize: 13, textAlign: 'center', marginTop: 4 },
  supportNumber: { color: COLORS.LIME, fontWeight: '700' },
  linkText: { color: `${COLORS.WHITE}88`, fontSize: 13, textAlign: 'center' },
  link: { color: COLORS.LIME, fontWeight: '700' },
  footer: { color: `${COLORS.WHITE}44`, fontSize: 11, textAlign: 'center', marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.WHITE, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, paddingBottom: 40, gap: 4 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.GRAY900, marginBottom: 12 },
  roleOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, marginBottom: 4 },
  roleOptionActive: { backgroundColor: `${COLORS.LIME}18` },
  roleOptionText: { fontSize: 15, color: COLORS.GRAY600, fontWeight: '500' },
  roleOptionTextActive: { color: COLORS.NAVY, fontWeight: '700' },
});
