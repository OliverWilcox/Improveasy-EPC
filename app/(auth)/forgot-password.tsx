import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, KeyboardAvoidingView, Platform,
  TouchableOpacity, TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Button, Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

type Step = 'email' | 'code' | 'password';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail]       = useState('');
  const [code, setCode]         = useState('');
  const [newPwd, setNewPwd]     = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showNew, setShowNew]   = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent]     = useState(false);
  const codeRef = useRef<TextInput>(null);

  // Step 1 — send code
  const handleSend = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setLoading(true);
    const { error } = await supabase.functions.invoke('reset-password', {
      body: { action: 'request', email: email.trim().toLowerCase() },
    });
    setLoading(false);
    if (error) { Alert.alert('Error', 'Could not send reset code. Please try again.'); return; }
    setStep('code');
    setTimeout(() => codeRef.current?.focus(), 300);
  };

  // Resend code from step 2
  const handleResend = async () => {
    setResending(true);
    await supabase.functions.invoke('reset-password', {
      body: { action: 'request', email: email.trim().toLowerCase() },
    });
    setResending(false);
    setCode('');
    setResent(true);
    setTimeout(() => setResent(false), 5000);
  };

  // Step 2 — verify code
  const handleVerifyCode = () => {
    if (code.replace(/\s/g, '').length !== 6) {
      Alert.alert('Invalid Code', 'Please enter the 6-digit code from your email.');
      return;
    }
    setStep('password');
  };

  // Step 3 — set new password
  const handleSetPassword = async () => {
    if (newPwd.length < 8) { Alert.alert('Too Short', 'Password must be at least 8 characters.'); return; }
    if (newPwd !== confirmPwd) { Alert.alert('Mismatch', 'Passwords do not match.'); return; }
    setLoading(true);
    const { error, data } = await supabase.functions.invoke('reset-password', {
      body: { action: 'verify', email: email.trim().toLowerCase(), code: code.trim(), newPassword: newPwd },
    });
    setLoading(false);
    if (error || data?.error) {
      Alert.alert('Error', data?.error || 'Invalid or expired code. Please try again.');
      setStep('code');
      setCode('');
      return;
    }
    Alert.alert(
      'Password Updated',
      'Your password has been changed. Please sign in with your new password.',
      [{ text: 'Sign In', onPress: () => router.replace('/(auth)/login') }],
    );
  };

  const goBack = () => {
    if (step === 'password') { setStep('code'); return; }
    if (step === 'code')     { setStep('email'); setCode(''); return; }
    router.back();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.root}>
      <View style={styles.bg}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <TouchableOpacity onPress={goBack} activeOpacity={0.7}>
              <View style={styles.backCircle}><Icons.arrowl color={COLORS.WHITE} size={15} /></View>
            </TouchableOpacity>
            <Logo size="sm" />
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.content}>

            {/* ── STEP 1: Enter email ────────────────────────────────────── */}
            {step === 'email' && (
              <>
                <View style={styles.iconCircle}><Icons.shield color={COLORS.LIME} size={36} /></View>
                <Text style={styles.title}>Forgot Password?</Text>
                <Text style={styles.subtitle}>Enter your email and we'll send you a 6-digit reset code.</Text>
                <View style={styles.fields}>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Email Address"
                    placeholderTextColor={`${COLORS.GRAY900}88`}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoFocus
                    style={styles.input}
                  />
                  <Button onPress={handleSend} full size="lg" disabled={loading || !email.trim()}>
                    {loading ? 'Sending…' : 'Send Reset Code'}
                  </Button>
                </View>
                <TouchableOpacity onPress={goBack} style={styles.linkBtn}>
                  <Text style={styles.linkText}>Back to Login</Text>
                </TouchableOpacity>
              </>
            )}

            {/* ── STEP 2: Enter code ────────────────────────────────────── */}
            {step === 'code' && (
              <>
                <View style={styles.iconCircle}>
                  <Text style={styles.iconEmoji}>✉️</Text>
                </View>
                <Text style={styles.title}>Check Your Email</Text>
                <Text style={styles.subtitle}>
                  We sent a 6-digit code to{'\n'}
                  <Text style={styles.emailHighlight}>{email}</Text>
                </Text>

                <TouchableOpacity style={styles.codeBox} activeOpacity={0.8} onPress={() => codeRef.current?.focus()}>
                  <TextInput
                    ref={codeRef}
                    value={code}
                    onChangeText={v => setCode(v.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    style={styles.codeInput}
                    placeholder="000000"
                    placeholderTextColor={`${COLORS.WHITE}33`}
                    autoFocus
                  />
                </TouchableOpacity>

                {resent && (
                  <View style={styles.resentBadge}>
                    <Icons.check color={COLORS.LIME} size={14} />
                    <Text style={styles.resentText}>New code sent to your email</Text>
                  </View>
                )}

                <Button onPress={handleVerifyCode} full size="lg" disabled={code.replace(/\s/g, '').length !== 6}>
                  Continue
                </Button>

                <TouchableOpacity onPress={handleResend} disabled={resending} style={styles.linkBtn}>
                  <Text style={styles.linkText}>{resending ? 'Resending…' : "Didn't get a code? Resend"}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => { setStep('email'); setCode(''); }} style={styles.linkBtn}>
                  <Text style={[styles.linkText, { color: `${COLORS.WHITE}44` }]}>Try a different email</Text>
                </TouchableOpacity>
              </>
            )}

            {/* ── STEP 3: Set new password ──────────────────────────────── */}
            {step === 'password' && (
              <>
                <View style={styles.iconCircle}><Icons.shield color={COLORS.LIME} size={36} /></View>
                <Text style={styles.title}>New Password</Text>
                <Text style={styles.subtitle}>Choose a strong password of at least 8 characters.</Text>

                <View style={styles.fields}>
                  <View style={styles.pwdWrap}>
                    <TextInput
                      value={newPwd}
                      onChangeText={setNewPwd}
                      placeholder="New Password"
                      placeholderTextColor={`${COLORS.WHITE}44`}
                      secureTextEntry={!showNew}
                      autoCapitalize="none"
                      autoFocus
                      style={styles.pwdInput}
                    />
                    <TouchableOpacity onPress={() => setShowNew(v => !v)} style={styles.eyeBtn} activeOpacity={0.7}>
                      <Icons.eye color={`${COLORS.WHITE}55`} size={18} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.pwdWrap}>
                    <TextInput
                      value={confirmPwd}
                      onChangeText={setConfirmPwd}
                      placeholder="Confirm Password"
                      placeholderTextColor={`${COLORS.WHITE}44`}
                      secureTextEntry={!showConfirm}
                      autoCapitalize="none"
                      style={styles.pwdInput}
                    />
                    <TouchableOpacity onPress={() => setShowConfirm(v => !v)} style={styles.eyeBtn} activeOpacity={0.7}>
                      <Icons.eye color={`${COLORS.WHITE}55`} size={18} />
                    </TouchableOpacity>
                  </View>
                  <Button onPress={handleSetPassword} full size="lg" disabled={loading || !newPwd || !confirmPwd}>
                    {loading ? <ActivityIndicator color={COLORS.NAVY} size="small" /> : 'Set New Password'}
                  </Button>
                </View>
              </>
            )}

          </View>
        </SafeAreaView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bg: { flex: 1, backgroundColor: COLORS.NAVY },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  backCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${COLORS.WHITE}20`, borderWidth: 1, borderColor: `${COLORS.WHITE}30`, justifyContent: 'center', alignItems: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 22 },
  iconCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: `${COLORS.LIME}15`, borderWidth: 2, borderColor: `${COLORS.LIME}40`, alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 38 },
  title: { fontSize: 30, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  subtitle: { fontSize: 15, color: `${COLORS.WHITE}bb`, textAlign: 'center', lineHeight: 22 },
  emailHighlight: { color: COLORS.LIME, fontWeight: '700' },
  fields: { width: '100%', gap: 12 },
  input: { backgroundColor: COLORS.WHITE, borderRadius: 12, padding: 16, fontSize: 15, color: COLORS.GRAY900, width: '100%' },
  codeBox: { width: '100%', backgroundColor: `${COLORS.WHITE}10`, borderRadius: 14, borderWidth: 2, borderColor: `${COLORS.LIME}50`, padding: 20, alignItems: 'center' },
  codeInput: { fontSize: 36, fontWeight: '900', color: COLORS.WHITE, letterSpacing: 12, textAlign: 'center', width: '100%' },
  resentBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: `${COLORS.LIME}18`, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: `${COLORS.LIME}35` },
  resentText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },
  pwdWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 16 },
  pwdInput: { flex: 1, fontSize: 15, color: COLORS.WHITE, paddingVertical: 15 },
  eyeBtn: { padding: 8 },
  linkBtn: { paddingVertical: 8 },
  linkText: { color: `${COLORS.WHITE}66`, fontSize: 13, textAlign: 'center' },
});
