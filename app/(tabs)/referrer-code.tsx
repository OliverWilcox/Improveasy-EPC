import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { COLORS } from "../../src/constants";
import { Icons } from "../../src/components/Icons";
import { useAuth } from "../../src/context/AuthContext";

const DC = {
  backgroundColor: "transparent",
  borderColor: "#E3FE0033",
  shadowColor: "transparent",
  elevation: 0,
} as const;

const COMMISSION_HIGHLIGHTS = [
  { icon: "🏠", label: "Loft Insulation", value: "£30" },
  { icon: "🧱", label: "Cavity Wall Insulation", value: "£50" },
  { icon: "🔥", label: "New Gas Boiler", value: "£100" },
  { icon: "🔋", label: "Battery Storage", value: "£100" },
  { icon: "♨️", label: "Air Source Heat Pump", value: "£500" },
  { icon: "☀️", label: "Solar PV", value: "£500" },
];

function EarningsCalc() {
  const [count, setCount] = useState(5);
  const potential = count * 600;
  return (
    <View style={[styles.calcBox, DC]}>
      <Text style={styles.calcTitle}>💰 Earnings Potential Calculator</Text>
      <Text style={styles.calcSub}>
        How many properties do you plan to register this month?
      </Text>
      <View style={styles.calcRow}>
        <TouchableOpacity
          onPress={() => setCount((c) => Math.max(1, c - 1))}
          style={styles.calcBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.calcBtnText}>−</Text>
        </TouchableOpacity>
        <View style={styles.calcNumBox}>
          <Text style={styles.calcNum}>{count}</Text>
          <Text style={styles.calcNumLabel}>properties</Text>
        </View>
        <TouchableOpacity
          onPress={() => setCount((c) => Math.min(30, c + 1))}
          style={styles.calcBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.calcBtnText}>+</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.calcResult}>
        <Text style={styles.calcResultLabel}>You could earn up to</Text>
        <Text style={styles.calcResultValue}>
          £{potential.toLocaleString()}
        </Text>
        <Text style={styles.calcResultSub}>
          based on a typical measure mix at £600 avg. per property
        </Text>
      </View>
    </View>
  );
}

export default function CommissionsScreen() {
  const { profile } = useAuth();
  const code = profile?.referrer_code ?? "—";
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Code display */}
        <View style={[styles.codeCard, DC]}>
          <Text style={styles.codeLabel}>Your Referrer Code</Text>
          <View style={styles.codeRow}>
            <Text style={styles.codeText}>{code}</Text>
          </View>
          <Text style={styles.codeSubtitle}>
            Use this code when registering a property — entering it gives your
            client{" "}
            <Text style={{ fontWeight: "800", color: COLORS.WHITE }}>
              10% off installation
            </Text>
            .
          </Text>
          <TouchableOpacity
            style={[styles.copyBtn, copied && styles.copyBtnDone]}
            onPress={handleCopy}
            activeOpacity={0.85}
          >
            <Icons.check color={copied ? COLORS.LIME : COLORS.NAVY} size={14} />
            <Text
              style={[styles.copyBtnText, copied && styles.copyBtnTextDone]}
            >
              {copied ? "Copied!" : "Copy code"}
            </Text>
          </TouchableOpacity>
        </View>

        <EarningsCalc />

        {/* Assessor benefit */}
        <View style={[styles.benefitCard, DC]}>
          <View style={styles.benefitHeader}>
            <Text style={styles.benefitEmoji}>🎉</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.benefitTitle}>Your Assessor Benefit</Text>
              <Text style={styles.benefitBody}>
                As an Improveasy-onboarded member, you can help your customers
                save an additional{" "}
                <Text style={{ fontWeight: "800", color: COLORS.WHITE }}>
                  10% off
                </Text>{" "}
                any installed energy savings measures by using your referral
                code when adding a property.
              </Text>
            </View>
          </View>
        </View>

        {/* Commission breakdown */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Commission per Measure</Text>
          <Text style={styles.sectionSubtitle}>
            Flat fee earned when each measure is installed
          </Text>
        </View>
        <View style={[styles.commissionCard, DC]}>
          {COMMISSION_HIGHLIGHTS.map((item, i) => (
            <View
              key={item.label}
              style={[styles.commRow, i > 0 && styles.commRowBorder]}
            >
              <Text style={styles.commIcon}>{item.icon}</Text>
              <Text style={styles.commLabel}>{item.label}</Text>
              <Text style={styles.commValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        {/* How it works */}
        <View style={[styles.howCard, DC]}>
          <Text style={styles.howTitle}>How It Works</Text>
          {[
            {
              n: "1",
              text: "Register a property and select recommended improvements.",
            },
            { n: "2", text: "Send the free energy guide to your client." },
            {
              n: "3",
              text: "Book a call through the app — your referrer code applies 10% off automatically.",
            },
            {
              n: "4",
              text: "Once improvements are installed, your commission is released.",
            },
          ].map((step) => (
            <View key={step.n} style={styles.howStep}>
              <View style={styles.howDot}>
                <Text style={styles.howDotText}>{step.n}</Text>
              </View>
              <Text style={styles.howStepText}>{step.text}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.NAVY },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },

  codeCard: { borderRadius: 14, padding: 20, gap: 14, borderWidth: 1 },
  codeLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: `${COLORS.WHITE}66`,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  codeRow: { flexDirection: "row", alignItems: "center" },
  codeText: {
    fontSize: 38,
    fontWeight: "900",
    color: COLORS.LIME,
    letterSpacing: 3,
    flex: 1,
  },
  codeSubtitle: { fontSize: 13, color: `${COLORS.WHITE}88`, lineHeight: 20 },
  copyBtn: {
    backgroundColor: COLORS.LIME,
    borderRadius: 10,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  copyBtnDone: {
    backgroundColor: `${COLORS.LIME}22`,
    borderWidth: 1.5,
    borderColor: COLORS.LIME,
  },
  copyBtnText: { fontSize: 14, fontWeight: "800", color: COLORS.NAVY },
  copyBtnTextDone: { color: COLORS.LIME },

  // Earnings calculator
  calcBox: { borderRadius: 14, padding: 18, borderWidth: 1, gap: 12 },
  calcTitle: { fontSize: 15, fontWeight: "800", color: COLORS.WHITE },
  calcSub: { fontSize: 12, color: `${COLORS.WHITE}88`, marginTop: -6 },
  calcRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
  },
  calcBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: `${COLORS.LIME}22`,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}44`,
    justifyContent: "center",
    alignItems: "center",
  },
  calcBtnText: {
    color: COLORS.LIME,
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 28,
  },
  calcNumBox: { alignItems: "center" },
  calcNum: { fontSize: 36, fontWeight: "900", color: COLORS.LIME },
  calcNumLabel: { fontSize: 11, color: `${COLORS.WHITE}66`, marginTop: -2 },
  calcResult: {
    backgroundColor: `${COLORS.LIME}12`,
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  calcResultLabel: { fontSize: 12, color: `${COLORS.WHITE}88` },
  calcResultValue: {
    fontSize: 28,
    fontWeight: "900",
    color: COLORS.LIME,
    marginVertical: 2,
  },
  calcResultSub: {
    fontSize: 11,
    color: `${COLORS.WHITE}55`,
    textAlign: "center",
  },

  benefitCard: { borderRadius: 14, padding: 16, borderWidth: 1 },
  benefitHeader: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  benefitEmoji: { fontSize: 28 },
  benefitTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.WHITE,
    marginBottom: 4,
  },
  benefitBody: { fontSize: 13, color: `${COLORS.WHITE}88`, lineHeight: 20 },

  sectionHeader: { gap: 2, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: COLORS.WHITE },
  sectionSubtitle: { fontSize: 12, color: `${COLORS.WHITE}55` },

  commissionCard: { borderRadius: 14, overflow: "hidden", borderWidth: 1 },
  commRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  commRowBorder: { borderTopWidth: 1, borderTopColor: `${COLORS.WHITE}10` },
  commIcon: { fontSize: 20, minWidth: 26 },
  commLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: `${COLORS.WHITE}cc`,
  },
  commValue: { fontSize: 15, fontWeight: "900", color: COLORS.LIME },

  howCard: { borderRadius: 14, padding: 18, gap: 14, borderWidth: 1 },
  howTitle: { fontSize: 14, fontWeight: "800", color: COLORS.WHITE },
  howStep: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  howDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: `${COLORS.LIME}22`,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}44`,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  howDotText: { color: COLORS.LIME, fontSize: 11, fontWeight: "900" },
  howStepText: {
    flex: 1,
    fontSize: 13,
    color: `${COLORS.WHITE}88`,
    lineHeight: 20,
  },
});
