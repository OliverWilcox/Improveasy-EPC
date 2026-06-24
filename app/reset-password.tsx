import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../src/constants';
import { Button, Logo } from '../src/components/UIComponents';
import { Icons } from '../src/components/Icons';
import { supabase } from '../src/services/supabase';
import { useAuth } from '../src/context/AuthContext';

export default function ResetPasswordScreen() {
  const { clearPasswordRecovery } = useAuth();
  const router = useRouter();
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleReset = async () => {
    if (newPwd.length < 8) {
      Alert.alert('Too Short', 'Password must be at least 8 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
      return;
    }
    setDone(true);
  };

  const handleDone = async () => {
    clearPasswordRecovery();
    await supabase.auth.signOut();
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.root}>
      <View style={styles.bg}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <View style={{ width: 40 }} />
            <Logo size="sm" />
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.content}>
            {done ? (
              <>
                <View style={styles.iconCircle}>
                  <Icons.chkcirc color={COLORS.LIME} size={40} />
                </View>
                <Text style={styles.title}>Password Updated</Text>
                <Text style={styles.subtitle}>
                  Your password has been changed successfully. You can now sign in with your new password.
                </Text>
                <Button onPress={handleDone} full size="lg">
                  Back to Login
                </Button>
              </>
            ) : (
              <>
                <View style={styles.iconCircle}>
                  <Icons.shield color={COLORS.LIME} size={36} />
                </View>
                <Text style={styles.title}>Set New Password</Text>
                <Text style={styles.subtitle}>
                  Choose a strong password of at least 8 characters.
                </Text>

                <View style={styles.fields}>
                  <View style={styles.pwdWrap}>
                    <TextInput
                      value={newPwd}
                      onChangeText={setNewPwd}
                      placeholder="New Password"
                      placeholderTextColor={`${COLORS.WHITE}44`}
                      secureTextEntry={!showNew}
                      autoCapitalize="none"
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

                  <Button
                    onPress={handleReset}
                    full
                    size="lg"
                    disabled={loading || !newPwd || !confirmPwd}
                  >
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
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 22 },
  iconCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: `${COLORS.LIME}15`, borderWidth: 2, borderColor: `${COLORS.LIME}40`, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  subtitle: { fontSize: 15, color: `${COLORS.WHITE}bb`, textAlign: 'center', lineHeight: 22 },
  fields: { width: '100%', gap: 12 },
  pwdWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 16 },
  pwdInput: { flex: 1, fontSize: 15, color: COLORS.WHITE, paddingVertical: 15 },
  eyeBtn: { padding: 8 },
});
