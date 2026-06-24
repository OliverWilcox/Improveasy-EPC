import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';

export default function PendingApprovalScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace('/(auth)/login')} activeOpacity={0.7}>
            <View style={styles.backCircle}>
              <Icons.arrowl color={COLORS.WHITE} size={15} />
            </View>
          </TouchableOpacity>
          <Logo size="sm" />
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconEmoji}>⏳</Text>
          </View>

          <Text style={styles.title}>Account Pending</Text>
          <Text style={styles.subtitle}>
            Your email has been verified. Your account is now being reviewed by the Improveasy team.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>What happens next?</Text>
            <View style={styles.step}>
              <View style={[styles.stepDot, { backgroundColor: COLORS.LIME }]} />
              <Text style={styles.stepText}>Our team reviews your application — usually within 60 minutes</Text>
            </View>
            <View style={styles.step}>
              <View style={[styles.stepDot, { backgroundColor: COLORS.LIME }]} />
              <Text style={styles.stepText}>You'll receive an email confirming your account is approved</Text>
            </View>
            <View style={styles.step}>
              <View style={[styles.stepDot, { backgroundColor: COLORS.LIME }]} />
              <Text style={styles.stepText}>Log in and start registering properties and earning commission</Text>
            </View>
          </View>

          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>Need help?</Text>
            <Text style={styles.infoText}>
              If you have any questions about your application, contact us at{' '}
              <Text style={styles.infoLink}>info@improveasy.com</Text>
              {' '}or call{' '}
              <Text style={styles.infoLink}>0161 504 0204</Text>
            </Text>
          </View>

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
  iconCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: `${COLORS.WHITE}10`, borderWidth: 2, borderColor: `${COLORS.WHITE}20`, alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 38 },
  title: { fontSize: 30, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center' },
  subtitle: { fontSize: 15, color: `${COLORS.WHITE}bb`, textAlign: 'center', lineHeight: 22 },
  card: { backgroundColor: `${COLORS.WHITE}10`, borderRadius: 14, padding: 20, width: '100%', gap: 14, borderWidth: 1, borderColor: `${COLORS.WHITE}15` },
  cardTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE, marginBottom: 4 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  stepDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  stepText: { fontSize: 13, color: `${COLORS.WHITE}cc`, lineHeight: 19, flex: 1 },
  infoBox: { backgroundColor: `${COLORS.WHITE}08`, borderRadius: 12, padding: 16, width: '100%', borderWidth: 1, borderColor: `${COLORS.WHITE}12`, gap: 6 },
  infoTitle: { fontSize: 13, fontWeight: '700', color: COLORS.WHITE },
  infoText: { fontSize: 12, color: `${COLORS.WHITE}aa`, lineHeight: 18 },
  infoLink: { color: COLORS.LIME, fontWeight: '600' },
  loginLink: { paddingVertical: 8 },
  loginLinkText: { color: `${COLORS.WHITE}66`, fontSize: 13, textAlign: 'center' },
});
