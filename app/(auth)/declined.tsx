import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { COLORS } from '../../src/constants';
import { Button, Logo } from '../../src/components/UIComponents';
import { Icons } from '../../src/components/Icons';

export default function DeclinedScreen() {
  const router = useRouter();

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={{ width: 40 }} />
          <Logo size="sm" />
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconEmoji}>✕</Text>
          </View>

          <Text style={styles.title}>Application{'\n'}Declined</Text>
          <Text style={styles.subtitle}>
            Unfortunately your account application was not approved at this time.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Common reasons for decline</Text>
            <View style={styles.item}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.itemText}>Incomplete or incorrect business information</Text>
            </View>
            <View style={styles.item}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.itemText}>Unable to verify your credentials</Text>
            </View>
            <View style={styles.item}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.itemText}>Business not eligible for the Improveasy partner programme</Text>
            </View>
          </View>

          <View style={styles.contactBox}>
            <Text style={styles.contactTitle}>Think this is a mistake?</Text>
            <Text style={styles.contactText}>
              Contact our team and we'll review your application again.
            </Text>
            <View style={styles.contactRow}>
              <Icons.send color={COLORS.LIME} size={14} />
              <Text style={styles.contactLink}>info@improveasy.com</Text>
            </View>
            <View style={styles.contactRow}>
              <Icons.bell color={COLORS.LIME} size={14} />
              <Text style={styles.contactLink}>0161 504 0204</Text>
            </View>
          </View>

          <Button onPress={() => router.replace('/(auth)/register')} full variant="ghost">
            Submit a New Application
          </Button>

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
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 20 },
  iconCircle: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#dc262615', borderWidth: 2, borderColor: '#dc262630', alignItems: 'center', justifyContent: 'center' },
  iconEmoji: { fontSize: 36, color: '#dc2626', fontWeight: '900' },
  title: { fontSize: 30, fontWeight: '900', color: COLORS.WHITE, textAlign: 'center', lineHeight: 36 },
  subtitle: { fontSize: 15, color: `${COLORS.WHITE}bb`, textAlign: 'center', lineHeight: 22 },
  card: { backgroundColor: `${COLORS.WHITE}08`, borderRadius: 14, padding: 18, width: '100%', gap: 10, borderWidth: 1, borderColor: `${COLORS.WHITE}12` },
  cardTitle: { fontSize: 13, fontWeight: '800', color: `${COLORS.WHITE}bb`, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  item: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  bullet: { color: '#dc2626', fontSize: 16, lineHeight: 20 },
  itemText: { fontSize: 13, color: `${COLORS.WHITE}aa`, lineHeight: 19, flex: 1 },
  contactBox: { backgroundColor: `${COLORS.LIME}10`, borderRadius: 12, padding: 16, width: '100%', gap: 8, borderWidth: 1, borderColor: `${COLORS.LIME}25` },
  contactTitle: { fontSize: 14, fontWeight: '800', color: COLORS.WHITE },
  contactText: { fontSize: 12, color: `${COLORS.WHITE}99`, lineHeight: 17 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactLink: { fontSize: 13, color: COLORS.LIME, fontWeight: '600' },
  loginLink: { paddingVertical: 8 },
  loginLinkText: { color: `${COLORS.WHITE}55`, fontSize: 13, textAlign: 'center' },
});
