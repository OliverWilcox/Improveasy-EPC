import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../../src/constants';
import { Card } from '../../src/components/UIComponents';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </Card>
  );
}

function Para({ children }: { children: string }) {
  return <Text style={styles.para}>{children}</Text>;
}

function Bullet({ children }: { children: string }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

export default function PrivacyScreen() {
  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Privacy & Security</Text>
          <Text style={styles.heroSub}>Last updated: June 2026</Text>
        </View>

        <Section title="1. Who We Are">
          <Para>
            Improveasy Ltd is the data controller for all personal information you provide through the
            Improveasy app. We are registered in England and Wales. If you have any questions about how
            we use your data, please contact us at info@improveasy.com or call 0800 024 8505.
          </Para>
        </Section>

        <Section title="2. What Data We Collect">
          <Para>We collect the following information when you use the Improveasy app:</Para>
          <Bullet>Your full name, email address, phone number and business or trading name</Bullet>
          <Bullet>Your role or trade type as selected during registration (e.g. DEA, Assessor, Plumber, Electrician)</Bullet>
          <Bullet>Bank account details you choose to provide for commission payments, including bank name, account holder name, sort code and account number</Bullet>
          <Bullet>Your business logo or profile image if you choose to upload one</Bullet>
          <Bullet>Property and resident details you enter when registering a property, including address, property type, build year, EPC rating and resident contact information</Bullet>
          <Bullet>Usage data such as log-ins, actions taken within the app, referrals submitted and commission earned</Bullet>
          <Bullet>Your unique referrer code and any referral activity associated with it</Bullet>
        </Section>

        <Section title="3. Resident Data and Your Responsibility">
          <Para>
            When using the Improveasy app during a property visit, you may enter personal information
            about the resident, including their name, phone number and address. By entering this
            information into the app, you confirm that:
          </Para>
          <Bullet>You are physically present at the property at the time of registration</Bullet>
          <Bullet>The resident is aware that their details are being submitted to Improveasy</Bullet>
          <Bullet>The resident has given their verbal permission for Improveasy to contact them regarding energy improvement measures</Bullet>
          <Bullet>You have explained to the resident the nature of the callback or survey appointment being arranged on their behalf</Bullet>
          <Para>
            It is your responsibility as the registered assessor to obtain this permission before
            submitting any resident data through the app. Improveasy Ltd will use resident data solely
            for the purpose of contacting the resident regarding the energy measures recommended during
            your visit.
          </Para>
        </Section>

        <Section title="4. How We Use Your Data">
          <Para>Your data is used solely to operate the Improveasy platform. Specifically:</Para>
          <Bullet>To create and manage your assessor account</Bullet>
          <Bullet>To process and track commission payments to your nominated bank account</Bullet>
          <Bullet>To match property referrals to your account using your unique referrer code</Bullet>
          <Bullet>To display your business logo on energy reports generated for your clients</Bullet>
          <Bullet>To send you notifications about your account status, referral updates and commission releases</Bullet>
          <Bullet>To contact you regarding your application, account activity or support requests</Bullet>
          <Bullet>To comply with our legal and regulatory obligations</Bullet>
        </Section>

        <Section title="5. Legal Basis for Processing">
          <Para>We process your personal data on the following legal bases under UK GDPR:</Para>
          <Bullet>Contract: processing necessary to fulfil our agreement with you as a registered assessor</Bullet>
          <Bullet>Legitimate interests: to operate and improve the Improveasy platform</Bullet>
          <Bullet>Legal obligation: to comply with applicable laws and regulations</Bullet>
          <Bullet>Consent: where you have given explicit consent, such as uploading a profile image or business logo</Bullet>
        </Section>

        <Section title="6. How We Share Your Data">
          <Para>
            We do not sell your personal data to third parties. We may share your data in the following
            limited circumstances:
          </Para>
          <Bullet>With Improveasy installation teams and surveyors for the purpose of fulfilling property referrals you have submitted</Bullet>
          <Bullet>With payment processing partners solely for the purpose of releasing commission payments to your bank account</Bullet>
          <Bullet>With regulatory authorities or law enforcement agencies where required by law</Bullet>
          <Bullet>With service providers who assist us in operating the app, all of whom are bound by data processing agreements</Bullet>
        </Section>

        <Section title="7. Bank Account Details">
          <Para>
            Bank account details you provide are used exclusively for the purpose of paying commission
            earned through the Improveasy platform. This information is encrypted and stored securely.
            We do not share your bank details with any third party other than our payment processing
            provider. You may update or remove your bank details at any time through Account Settings
            in the app.
          </Para>
        </Section>

        <Section title="8. Data Retention">
          <Para>
            We retain your personal data for as long as your account is active. If you delete your
            account, your personal data will be removed from our systems within 30 days, with the
            exception of:
          </Para>
          <Bullet>Financial records relating to commission payments, which we are required to retain for 7 years under HMRC regulations</Bullet>
          <Bullet>Any data we are required to retain under applicable law or regulation</Bullet>
        </Section>

        <Section title="9. Your Rights">
          <Para>Under UK GDPR you have the following rights in relation to your personal data:</Para>
          <Bullet>Right of access: you can request a copy of the data we hold about you</Bullet>
          <Bullet>Right to rectification: you can ask us to correct inaccurate data</Bullet>
          <Bullet>Right to erasure: you can ask us to delete your data, subject to legal retention requirements</Bullet>
          <Bullet>Right to restriction: you can ask us to limit how we use your data</Bullet>
          <Bullet>Right to data portability: you can request your data in a portable format</Bullet>
          <Bullet>Right to object: you can object to certain types of processing</Bullet>
          <Para>
            To exercise any of these rights please contact us at info@improveasy.com. We will
            respond within 30 days. You also have the right to lodge a complaint with the Information
            Commissioner's Office (ICO) at www.ico.org.uk.
          </Para>
        </Section>

        <Section title="10. Security">
          <Para>
            We take the security of your data seriously. We implement appropriate technical and
            organisational measures to protect your personal information against unauthorised access,
            loss or disclosure. These measures include:
          </Para>
          <Bullet>Encryption of sensitive data including bank account details</Bullet>
          <Bullet>Secure HTTPS connections throughout the app</Bullet>
          <Bullet>Access controls limiting who within Improveasy can view your data</Bullet>
          <Bullet>Regular security reviews of our systems and processes</Bullet>
          <Para>
            While we take all reasonable steps to protect your data, no method of transmission over
            the internet is completely secure. If you believe your account has been compromised please
            contact us immediately at info@improveasy.com or call 0800 024 8505.
          </Para>
        </Section>

        <Section title="11. Cookies and Usage Data">
          <Para>
            The Improveasy app collects usage data such as log-in times, features accessed and actions
            taken within the app. This data is used to improve the platform, resolve technical issues
            and understand how assessors use the app. We do not use this data for advertising purposes.
          </Para>
        </Section>

        <Section title="12. Changes to This Policy">
          <Para>
            We may update this Privacy & Security Policy from time to time. When we do, we will update
            the "Last updated" date at the top of this document and notify you via the app. Continued
            use of the Improveasy app following any update constitutes your acceptance of the revised
            policy.
          </Para>
        </Section>

        <Section title="13. Contact Us">
          <Para>
            If you have any questions, concerns or requests relating to this policy or how we handle
            your data, please contact us:
          </Para>
          <Bullet>Email: info@improveasy.com</Bullet>
          <Bullet>Phone: 0800 024 8505</Bullet>
          <Bullet>Post: Improveasy Ltd, England and Wales</Bullet>
          <Para>
            This policy applies to all users of the Improveasy app including assessors, DEAs,
            tradespeople and any other registered members.
          </Para>
        </Section>

        <Text style={styles.footer}>© 2026 Improveasy Ltd. All rights reserved.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scrollContent: { padding: 16, gap: 12 },
  hero: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 22, marginBottom: 4, borderWidth: 1, borderColor: `${COLORS.LIME}33` },
  heroTitle: { color: COLORS.WHITE, fontSize: 22, fontWeight: '900' },
  heroSub: { color: `${COLORS.WHITE}88`, fontSize: 13, marginTop: 4 },
  card: { padding: 18, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.WHITE },
  para: { fontSize: 13, color: '#8ba3bc', lineHeight: 20 },
  bulletRow: { flexDirection: 'row', gap: 8, paddingLeft: 4 },
  bulletDot: { fontSize: 13, color: COLORS.LIME, lineHeight: 20, fontWeight: '700' },
  bulletText: { fontSize: 13, color: '#8ba3bc', lineHeight: 20, flex: 1 },
  footer: { textAlign: 'center', fontSize: 11, color: '#5a7a9a', paddingVertical: 8 },
});
