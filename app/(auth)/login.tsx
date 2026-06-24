import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Button, Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';
import { useAuth } from '../../src/context/AuthContext';

// Large EPC bars filling background like the reference design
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

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    const { error } = await signIn(email.trim(), password);
    setLoading(false);
    if (error) Alert.alert('Login Failed', error);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.root}>
      <View style={styles.bg}>
        <EPCBackground />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          {/* Header: back button left, logo centred, spacer right */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.7}>
              <View style={styles.backCircle}>
                <Icons.arrowl color={COLORS.WHITE} size={15} />
              </View>
            </TouchableOpacity>
            <Logo size="sm" />
            <View style={styles.headerSpacer} />
          </View>

          {/* Everything else bottom-aligned */}
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Title + subtitle with gap before inputs */}
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>Please enter your credentials to continue</Text>

            {/* Inputs below with a defined gap */}
            <View style={styles.fields}>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email Address"
                placeholderTextColor={`${COLORS.GRAY900}88`}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />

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

              <Button onPress={handleLogin} full size="lg" disabled={loading}>
                {loading ? 'Logging in…' : 'Login'}
              </Button>
            </View>

            <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')} style={{ alignSelf: 'center', marginTop: 16 }}>
              <Text style={styles.link}>Forgot password?</Text>
            </TouchableOpacity>
            <Text style={styles.linkText}>
              No account?{' '}
              <Text style={styles.link} onPress={() => router.push('/(auth)/register')}>Sign up</Text>
            </Text>
            <Text style={styles.footer}>© 2026 Improveasy Ltd. All rights reserved.</Text>
          </ScrollView>
        </SafeAreaView>
      </View>
    </KeyboardAvoidingView>
  );
}

const bg = StyleSheet.create({
  wrap: { position: 'absolute', top: '12%', left: -50, opacity: 0.18, transform: [{ rotate: '-8deg' }], gap: 8 },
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
  scroll: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 24, paddingBottom: 32, gap: 0 },
  title: { color: COLORS.WHITE, fontSize: 40, fontWeight: '900', textAlign: 'center', marginBottom: 6 },
  subtitle: { color: `${COLORS.WHITE}bb`, fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  fields: { width: '100%', gap: 12 },
  input: { backgroundColor: COLORS.WHITE, borderRadius: 12, padding: 16, fontSize: 15, color: COLORS.GRAY900, width: '100%' },
  pwdWrap: { position: 'relative', width: '100%' },
  pwdInput: { paddingRight: 50 },
  eyeBtn: { position: 'absolute', right: 16, top: 0, bottom: 0, justifyContent: 'center' },
  linkText: { color: `${COLORS.WHITE}88`, fontSize: 13, textAlign: 'center', marginTop: 20 },
  link: { color: COLORS.LIME, fontWeight: '700' },
  footer: { color: `${COLORS.WHITE}44`, fontSize: 11, textAlign: 'center', marginTop: 8 },
});
