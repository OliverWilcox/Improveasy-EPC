import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Button, Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { supabase } from '../../src/services/supabase';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const handleVerify = async () => {
    const trimmed = code.replace(/\s/g, '');
    if (trimmed.length !== 6) {
      Alert.alert('Invalid Code', 'Please enter the 6-digit code from your email.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email || '',
      token: trimmed,
      type: 'signup',
    });
    setLoading(false);
    if (error) {
      Alert.alert('Incorrect Code', 'That code is invalid or has expired. Please check your email or request a new code.');
      return;
    }
    // Verified — auth state listener in AuthContext will redirect to pending-approval
  };

  const handleResend = async () => {
    setResending(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email || '' });
    setResending(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setResent(true);
    setCode('');
    setTimeout(() => setResent(false), 5000);
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
            <View style={styles.backCircle}>
              <Icons.arrowl color={COLORS.WHITE} size={15} />
            </View>
          </TouchableOpacity>
          <Logo size="sm" />
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconEmoji}>✉️</Text>
          </View>

          <Text style={styles.title}>Check Your Email</Text>
          <Text style={styles.subtitle}>
            We sent a 6-digit code to{'\n'}
            <Text style={styles.emailText}>{email || 'your email address'}</Text>
          </Text>

          {/* Code input */}
          <TouchableOpacity style={styles.codeBox} activeOpacity={0.8} onPress={() => inputRef.current?.focus()}>
            <TextInput
              ref={inputRef}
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

          <Button
            onPress={handleVerify}
            full
            size="lg"
            disabled={loading || code.replace(/\s/g, '').length !== 6}
          >
            {loading ? <ActivityIndicator color={COLORS.NAVY} size="small" /> : 'Verify Email'}
          </Button>

          <View style={styles.infoBox}>
            <Icons.info color={COLORS.LIME} size={16} />
            <Text style={styles.infoText}>
              Once verified, your account will be reviewed by the Improveasy team. You'll receive an email when approved.
            </Text>
          </View>

          <TouchableOpacity onPress={handleResend} disabled={resending} style={styles.resendBtn}>
            <Text style={styles.resendText}>
              {resending ? 'Resending…' : "Didn't get a code? Resend"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={styles.loginLink}>
            <Text style={styles.loginLinkText}>Back to Login</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.NAVY },
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 16, paddingBottom: 4 },
  backCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: `${COLORS.WHITE}20`, borderWidth: 1, borderColor: `${COLORS.WHITE}30`, justifyContent: 'center', alignItems: 'center' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 20 },
  iconCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: `${COLORS.LIME}20`, borderWidth: 2, borderColor: `${COLORS.LIME}50`, alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 38 },
  title: { fontSize: 30, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  subtitle: { fontSize: 15, color: `${COLORS.WHITE}bb`, textAlign: 'center', lineHeight: 22 },
  emailText: { color: COLORS.LIME, fontWeight: '700' },
  codeBox: { width: '100%', backgroundColor: `${COLORS.WHITE}10`, borderRadius: 14, borderWidth: 2, borderColor: `${COLORS.LIME}50`, padding: 20, alignItems: 'center' },
  codeInput: { fontSize: 36, fontWeight: '900', color: COLORS.WHITE, letterSpacing: 12, textAlign: 'center', width: '100%' },
  resentBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: `${COLORS.LIME}18`, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: `${COLORS.LIME}35` },
  resentText: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },
  infoBox: { flexDirection: 'row', gap: 10, backgroundColor: `${COLORS.LIME}15`, borderRadius: 10, padding: 14, width: '100%', alignItems: 'flex-start', borderWidth: 1, borderColor: `${COLORS.LIME}30` },
  infoText: { fontSize: 12, color: `${COLORS.WHITE}cc`, lineHeight: 18, flex: 1 },
  resendBtn: { paddingVertical: 4 },
  resendText: { color: `${COLORS.WHITE}77`, fontSize: 13, textAlign: 'center' },
  loginLink: { paddingVertical: 8 },
  loginLinkText: { color: `${COLORS.WHITE}55`, fontSize: 13, textAlign: 'center' },
});
