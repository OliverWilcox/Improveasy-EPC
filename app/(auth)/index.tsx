import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  FlatList,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "../../src/constants";
import { Button, Logo } from "../../src/components/UIComponents";
import { TrustpilotLogo } from "../../src/components/svg/TrustpilotLogo";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");
const isSmall = SCREEN_H < 700;

const POLICY_DATE = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const SLIDES = [
  {
    key: "earn",
    emoji: "💷",
    title: "Earn Commission Per Property",
    body: "Generate commission every time one of your clients installs an energy improvement. Earn from £30 up to £500 per measure — the more you register, the more you earn!",
    accent: COLORS.LIME,
  },
  {
    key: "commission",
    emoji: "💰",
    title: "Earn on Every Measure",
    body: "Loft Insulation £30 · Cavity Wall £50 · Gas Boiler £100 · Battery Storage £100 · Solar PV £500 · Air Source Heat Pump £500",
    accent: "#4ade80",
  },
  {
    key: "referrer",
    emoji: "🎁",
    title: "Your Assessor Advantage",
    body: "As an Improveasy assessor, earn an additional 10% on all energy saving measures. Share your unique referrer code with clients — they get 10% off installation on the day!",
    accent: "#a78bfa",
  },
  {
    key: "steps",
    emoji: "✅",
    title: "2 Simple Steps",
    body: "Register a property and select the best improvements, leave the rest to us. Once an Energy Improvement is installed you will earn commission.",
    accent: "#4ade80",
  },
  {
    key: "report",
    emoji: "📊",
    title: "Free Energy Report",
    body: "Instantly Generate a Free in-depth Energy Report for your clients. Offering detailed information more tailored than traditional EPC's.",
    accent: "#60a5fa",
  },
  {
    key: "grants",
    emoji: "🎁",
    title: "Free Grant Checker",
    body: "Enhance your service by helping your clients access Free Government Grants. We handle the paperwork – you earn commission!",
    accent: "#a78bfa",
  },
  {
    key: "quick",
    emoji: "⚡",
    title: "Quick & Professional",
    body: "Takes just 5 minutes. No technical knowledge required – the app guides you through from start to finish.",
    accent: COLORS.LIME,
  },
];

const TICK_ITEMS = [
  "DEA's",
  "Assessors",
  "Lead Gens",
  "Estate Agents",
  "Plumbers",
  "Electricians",
  "Builders",
  "and more…",
];

const PRIVACY_POLICY = `Last updated: ${POLICY_DATE}

1. Who We Are
Improveasy Ltd is a company registered in England and Wales. We operate the Improveasy app, which connects energy assessors, tradespeople, and property professionals with homeowners seeking energy improvements.

Contact: privacy@improveasy.co.uk

2. Information We Collect
We collect the following personal information when you register and use our app:
• Full name, email address, phone number
• Business name and type
• Property addresses you register
• Assessment data and energy improvement recommendations
• Commission and payment information
• Device information and usage analytics

3. How We Use Your Information
We use your information to:
• Provide and manage your account
• Process property assessments and generate energy reports
• Calculate and pay commission
• Send service communications and notifications
• Comply with legal obligations
• Improve our services

4. Legal Basis for Processing
We process your personal data under the following legal bases (UK GDPR):
• Contract performance — to deliver the services you've signed up for
• Legitimate interests — to improve our platform and prevent fraud
• Legal obligation — to comply with financial and regulatory requirements
• Consent — for marketing communications (you may withdraw at any time)

5. Sharing Your Information
We may share your data with:
• Energy installation partners to fulfil your clients' orders
• Payment processors for commission payments
• Cloud service providers hosting our platform
• Regulatory bodies where required by law

We do not sell your personal data to third parties.

6. Data Retention
We retain your personal data for as long as your account is active and for up to 6 years after closure to comply with financial and legal obligations.

7. Your Rights
Under UK GDPR, you have the right to:
• Access your personal data
• Correct inaccurate data
• Request deletion of your data
• Object to or restrict processing
• Data portability
• Withdraw consent at any time

To exercise your rights, contact privacy@improveasy.co.uk

8. Cookies and Analytics
Our app uses analytics tools to understand how users interact with the service. No advertising cookies are used.

9. Security
We use industry-standard encryption and security practices to protect your data. All data is stored on secure servers within the UK/EEA.

10. Changes to This Policy
We may update this policy from time to time. We will notify you of significant changes via the app or email.

11. Contact Us
Improveasy Ltd
Email: privacy@improveasy.co.uk`;

const TERMS_OF_SERVICE = `Last updated: ${POLICY_DATE}

1. Acceptance of Terms
By registering for and using the Improveasy app, you agree to these Terms of Service. If you do not agree, please do not use the app.

2. Eligibility
You must be at least 18 years old and operate as a legitimate business professional (such as a DEA, energy assessor, estate agent, or tradesperson) to use Improveasy.

3. Your Account
You are responsible for maintaining the confidentiality of your account credentials. You must provide accurate information during registration. Improveasy reserves the right to suspend or terminate accounts that violate these terms.

4. Services
Improveasy provides a platform that allows registered users to:
• Register residential properties for energy assessments
• Generate free energy improvement reports
• Check client eligibility for government grants
• Earn commission when clients proceed with energy improvements

5. Commission
Commission is earned when a client you have referred successfully completes the installation of an approved energy improvement through Improveasy's partner network. Commission rates are set by Improveasy and may change with 30 days' notice. Commission payments are subject to successful installation verification.

6. Acceptable Use
You must not:
• Provide false or misleading information about properties or clients
• Use the platform for any unlawful purpose
• Attempt to circumvent our systems or reverse-engineer the app
• Harass, mislead, or pressure clients into proceeding with improvements

7. Intellectual Property
All content, branding, and software within the Improveasy app is owned by Improveasy Ltd. You may not copy, modify, or distribute any part of the platform without written consent.

8. Limitation of Liability
Improveasy Ltd is not liable for indirect, incidental, or consequential damages arising from use of the platform. Our total liability shall not exceed the commission earned by you in the preceding 3 months.

9. Termination
We reserve the right to terminate your account at any time for breach of these terms. You may close your account at any time by contacting support@improveasy.co.uk.

10. Governing Law
These terms are governed by the laws of England and Wales. Any disputes shall be subject to the exclusive jurisdiction of the courts of England and Wales.

11. Contact
Improveasy Ltd
Email: support@improveasy.co.uk`;

const EPCBars = () => (
  <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
    <View style={epc.wrap}>
      {[
        { r: "A", c: "#00a651", w: 120 },
        { r: "B", c: "#69b531", w: 155 },
        { r: "C", c: "#c3d525", w: 190 },
        { r: "D", c: "#ffd500", w: 225 },
        { r: "E", c: "#fca428", w: 260 },
        { r: "F", c: "#f15a24", w: 295 },
        { r: "G", c: "#ed1c24", w: 330 },
      ].map(({ r, c, w }) => (
        <View key={r} style={[epc.bar, { backgroundColor: c, width: w }]}>
          <Text style={epc.letter}>{r}</Text>
        </View>
      ))}
    </View>
    <BlurView intensity={35} tint="dark" style={StyleSheet.absoluteFillObject} />
  </View>
);

function PolicyModal({
  visible,
  onClose,
  title,
  content,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  content: string;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={modal.container}>
        <View style={modal.header}>
          <Text style={modal.title}>{title}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={modal.closeBtn}
            activeOpacity={0.7}
          >
            <Text style={modal.closeText}>✕</Text>
          </TouchableOpacity>
        </View>
        <ScrollView
          style={modal.body}
          contentContainerStyle={modal.bodyContent}
        >
          <Text style={modal.content}>{content}</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

// Wrap slides with clones at each end for infinite looping
const LOOPED_SLIDES = [SLIDES[SLIDES.length - 1], ...SLIDES, SLIDES[0]];

export default function LandingScreen() {
  const router = useRouter();
  const [activeSlide, setActiveSlide] = useState(0);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const flatRef = useRef<FlatList>(null);
  const flatIdxRef = useRef(1);

  // Start at index 1 (skip the clone of last at position 0)
  useEffect(() => {
    const t = setTimeout(() => {
      flatRef.current?.scrollToIndex({ index: 1, animated: false });
    }, 50);
    return () => clearTimeout(t);
  }, []);

  // Auto-advance — always scroll forward
  useEffect(() => {
    const timer = setInterval(() => {
      const next = flatIdxRef.current + 1;
      flatRef.current?.scrollToIndex({ index: next, animated: true });
      flatIdxRef.current = next;

      if (next === LOOPED_SLIDES.length - 1) {
        // Arrived at clone of first — update dot to 0, then silently jump to real first
        setActiveSlide(0);
        setTimeout(() => {
          flatRef.current?.scrollToIndex({ index: 1, animated: false });
          flatIdxRef.current = 1;
        }, 350);
      } else {
        setActiveSlide(next - 1);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  // Handle manual swipes hitting the clone positions
  const onMomentumScrollEnd = (e: any) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (SCREEN_W - 32));
    flatIdxRef.current = idx;

    if (idx === 0) {
      // Swiped back past first — silently jump to real last
      setActiveSlide(SLIDES.length - 1);
      setTimeout(() => {
        flatRef.current?.scrollToIndex({ index: SLIDES.length, animated: false });
        flatIdxRef.current = SLIDES.length;
      }, 50);
    } else if (idx === LOOPED_SLIDES.length - 1) {
      // Swiped past last — silently jump to real first
      setActiveSlide(0);
      setTimeout(() => {
        flatRef.current?.scrollToIndex({ index: 1, animated: false });
        flatIdxRef.current = 1;
      }, 50);
    } else {
      setActiveSlide(idx - 1);
    }
  };

  return (
    <LinearGradient
      colors={["#1a2875", "#0b1648"]}
      style={styles.root}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
    >
      <EPCBars />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.logoRow}>
          <Logo size="lg" />
        </View>

        <View style={styles.headerBlock}>
          <Text style={styles.heroTitle}>
            Earn Commission Easy{"\n"}with Improveasy
          </Text>
          <View style={styles.trustpilotBlock}>
            <TrustpilotLogo width={isSmall ? 72 : 88} />
            <View style={styles.trustpilotRow}>
              <Text style={styles.trustpilotStars}>★★★★★</Text>
              <Text style={styles.trustpilotLabel}>Excellent</Text>
            </View>
          </View>
          <View style={styles.onboardingRow}>
            <View style={styles.tickWrap}>
              {TICK_ITEMS.map((item) => (
                <View key={item} style={styles.tickItem}>
                  <Text style={styles.tickIcon}>✓</Text>
                  <Text style={styles.tickText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.inner}>
          <View style={styles.carouselSection}>
          <View style={styles.carouselWrap}>
            <FlatList
              ref={flatRef}
              data={LOOPED_SLIDES}
              keyExtractor={(s, i) => `${s.key}-${i}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              bounces={false}
              scrollEventThrottle={16}
              onMomentumScrollEnd={onMomentumScrollEnd}
              getItemLayout={(_, index) => ({ length: SCREEN_W - 32, offset: (SCREEN_W - 32) * index, index })}
              renderItem={({ item: slide }) => (
                <View style={[styles.slide, { width: SCREEN_W - 32 }]}>
                  <View
                    style={[
                      styles.slideEmojiWrap,
                      {
                        borderColor: `${slide.accent}60`,
                        shadowColor: slide.accent,
                        shadowOpacity: 0.9,
                        shadowRadius: 24,
                      },
                    ]}
                  >
                    <Text style={styles.slideEmoji}>{slide.emoji}</Text>
                  </View>
                  <Text style={[styles.slideTitle, { color: slide.accent }]}>
                    {slide.title}
                  </Text>
                  <Text style={styles.slideBody}>{slide.body}</Text>
                </View>
              )}
            />
          </View>

          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, activeSlide === i && styles.dotActive]}
              />
            ))}
          </View>
          </View>

          <View style={styles.bottom}>
            <View style={styles.btnRow}>
              <Button
                onPress={() => router.push("/(auth)/register")}
                size="lg"
                style={styles.btnHalf}
              >
                Get Started
              </Button>
              <Button
                onPress={() => router.push("/(auth)/login")}
                size="lg"
                variant="green"
                style={styles.btnHalf}
              >
                Login
              </Button>
            </View>
            <View style={styles.policyRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowPrivacy(true)}
              >
                <Text style={styles.policyLink}>Privacy Policy</Text>
              </TouchableOpacity>
              <Text style={styles.policySep}> | </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowTerms(true)}
              >
                <Text style={styles.policyLink}>Terms of Service</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.copyright}>
              © 2026 Improveasy Ltd. All rights reserved.
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <PolicyModal
        visible={showPrivacy}
        onClose={() => setShowPrivacy(false)}
        title="Privacy Policy"
        content={PRIVACY_POLICY}
      />
      <PolicyModal
        visible={showTerms}
        onClose={() => setShowTerms(false)}
        title="Terms of Service"
        content={TERMS_OF_SERVICE}
      />
    </LinearGradient>
  );
}

const epc = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: -20,
    opacity: 0.18,
    transform: [{ rotate: "-10deg" }],
    gap: 6,
    paddingTop: 10,
  },
  bar: {
    height: 38,
    borderRadius: 4,
    justifyContent: "center",
    paddingLeft: 10,
  },
  letter: { color: "#fff", fontWeight: "900", fontSize: 18 },
});

const modal = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: `${COLORS.WHITE}15`,
  },
  title: { color: COLORS.WHITE, fontSize: 18, fontWeight: "800" },
  closeBtn: { padding: 4 },
  closeText: { color: `${COLORS.WHITE}88`, fontSize: 20 },
  body: { flex: 1 },
  bodyContent: { padding: 20, paddingBottom: 48 },
  content: { color: `${COLORS.WHITE}cc`, fontSize: 14, lineHeight: 22 },
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 16 },
  logoRow: { alignItems: "center", marginTop: isSmall ? 6 : 20, marginBottom: isSmall ? 4 : 10 },

  headerBlock: { gap: isSmall ? 6 : 10, marginBottom: 4, marginTop: isSmall ? 4 : 16 },
  heroTitle: {
    color: COLORS.WHITE,
    fontSize: isSmall ? 21 : 26,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: isSmall ? 27 : 34,
    marginTop: isSmall ? 6 : 20,
  },
  onboardingRow: { gap: isSmall ? 6 : 10 },
  trustpilotBlock: {
    alignItems: "center",
    gap: 4,
    marginBottom: isSmall ? 2 : 4,
  },
  trustpilotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  trustpilotStars: { color: "#00b67a", fontSize: 14, letterSpacing: 1 },
  trustpilotLabel: { color: COLORS.WHITE, fontSize: 12, fontWeight: "700" },
  tickWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: isSmall ? 4 : 6,
  },
  tickItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: `${COLORS.WHITE}0d`,
    borderRadius: 20,
    paddingHorizontal: isSmall ? 8 : 10,
    paddingVertical: isSmall ? 3 : 5,
    borderWidth: 0.5,
    borderColor: `${COLORS.WHITE}22`,
  },
  tickIcon: { color: COLORS.LIME, fontSize: 11, fontWeight: "900" },
  tickText: { color: `${COLORS.WHITE}cc`, fontSize: isSmall ? 11 : 13, fontWeight: "600" },

  inner: { flex: 1, justifyContent: "space-between" },
  carouselSection: { flex: 1, justifyContent: "center" },
  carouselWrap: { height: isSmall ? 170 : 220 },
  slide: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    gap: isSmall ? 8 : 12,
  },
  slideEmojiWrap: {
    width: isSmall ? 64 : 80,
    height: isSmall ? 64 : 80,
    borderRadius: isSmall ? 32 : 40,
    borderWidth: 2,
    backgroundColor: `${COLORS.WHITE}10`,
    justifyContent: "center",
    alignItems: "center",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 24,
    elevation: 16,
  },
  slideEmoji: { fontSize: isSmall ? 24 : 32 },
  slideTitle: {
    fontSize: isSmall ? 17 : 20,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: isSmall ? 22 : 26,
  },
  slideBody: {
    color: `${COLORS.WHITE}bb`,
    fontSize: isSmall ? 12 : 13,
    textAlign: "center",
    lineHeight: isSmall ? 17 : 20,
    paddingHorizontal: 8,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 7,
    marginTop: isSmall ? 6 : 10,
    marginBottom: isSmall ? 8 : 16,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: `${COLORS.WHITE}30`,
  },
  dotActive: {
    backgroundColor: COLORS.LIME,
    width: 20,
  },
  bottom: { gap: isSmall ? 6 : 10, paddingBottom: isSmall ? 8 : 16 },
  btnRow: { flexDirection: "row", gap: 12 },
  btnHalf: {
    flex: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
  },
  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  policyLink: { color: `${COLORS.WHITE}88`, fontSize: 12, fontWeight: "600" },
  policySep: { color: `${COLORS.WHITE}44`, fontSize: 12 },
  copyright: { color: `${COLORS.WHITE}44`, fontSize: 11, textAlign: "center" },
});
