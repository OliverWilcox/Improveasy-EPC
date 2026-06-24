import React from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ViewStyle, TextStyle, TextInputProps, StyleProp } from 'react-native';
import { COLORS, getEPCRating } from '../constants';
import { Icons } from './Icons';
import { ImproveasyLogo } from './svg/ImproveasyLogo';

type ButtonVariant = 'primary' | 'navy' | 'green' | 'ghost' | 'danger' | 'success' | 'warn' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export const Button = ({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  full = false,
  style = {},
}: {
  children: React.ReactNode;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  full?: boolean;
  style?: StyleProp<ViewStyle>;
}) => {
  const sizes = {
    sm: { paddingVertical: 6, paddingHorizontal: 12, fontSize: 12 },
    md: { paddingVertical: 9, paddingHorizontal: 17, fontSize: 13 },
    lg: { paddingVertical: 14, paddingHorizontal: 26, fontSize: 16 },
  };

  const variants: Record<ButtonVariant, { backgroundColor: string; color: string; borderWidth?: number; borderColor?: string }> = {
    primary: { backgroundColor: COLORS.LIME, color: COLORS.NAVY },
    navy: { backgroundColor: COLORS.NAVY, color: COLORS.WHITE },
    green: { backgroundColor: COLORS.GREEN, color: COLORS.WHITE },
    ghost: { backgroundColor: 'transparent', color: COLORS.WHITE, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' },
    danger: { backgroundColor: '#fee2e2', color: '#dc2626' },
    success: { backgroundColor: `${COLORS.LIME}20`, color: COLORS.LIME },
    warn: { backgroundColor: '#fef3c7', color: '#92400e' },
    outline: { backgroundColor: 'transparent', color: COLORS.NAVY, borderWidth: 1.5, borderColor: COLORS.NAVY },
  };

  const sizeStyle = sizes[size] || sizes.md;
  const variantStyle = variants[variant] || variants.primary;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        sizeStyle,
        variantStyle,
        full && { width: '100%' },
        disabled && { opacity: 0.6 },
        style,
      ]}
    >
      {(Array.isArray(children) ? children : [children]).map((child, i) =>
        typeof child === 'string' || typeof child === 'number' ? (
          <Text key={i} style={[styles.buttonText, { color: variantStyle.color, fontSize: sizeStyle.fontSize }]}>
            {child}
          </Text>
        ) : (
          <React.Fragment key={i}>{child}</React.Fragment>
        )
      )}
    </TouchableOpacity>
  );
};

export const Card = ({ children, onPress, style = {} }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) => (
  <TouchableOpacity
    activeOpacity={onPress ? 0.7 : 1}
    onPress={onPress}
    style={[styles.card, style]}
    disabled={!onPress}
  >
    {children}
  </TouchableOpacity>
);

export const Badge = ({ label, color = '#6366f1', bg = '#eef2ff' }: { label: string; color?: string; bg?: string }) => (
  <View style={[styles.badge, { backgroundColor: bg }]}>
    <Text style={[styles.badgeText, { color }]}>{label}</Text>
  </View>
);

export const Input = ({
  value,
  onChangeText,
  placeholder,
  type = 'default',
  style = {},
  ...props
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  type?: TextInputProps['keyboardType'];
  style?: StyleProp<TextStyle>;
} & Omit<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'keyboardType' | 'style'>) => (
  <TextInput
    value={value}
    onChangeText={onChangeText}
    placeholder={placeholder}
    keyboardType={type}
    style={[styles.input, style]}
    placeholderTextColor={COLORS.GRAY400}
    {...props}
  />
);

export const Logo = ({ size = 'md', light = false }: { size?: 'sm' | 'md' | 'lg'; light?: boolean }) => {
  const sizes = { sm: 30, md: 38, lg: 54 };
  const fontSizes = { sm: 13, md: 16, lg: 22 };
  const sz = sizes[size];
  const fontSize = fontSizes[size];

  return (
    <View style={styles.logoContainer}>
      <BoltLogo sz={sz} />
      <Text style={[styles.logoText, { color: light ? COLORS.NAVY : COLORS.WHITE, fontSize }]}>
        Improveasy
      </Text>
    </View>
  );
};

export const BoltLogo = ({ sz = 40 }: { sz?: number }) => (
  <ImproveasyLogo size={sz} />
);

export const Stat = ({ icon, label, value, accent = COLORS.NAVY, sub, style = {} }: { icon: React.ReactNode; label: string; value: string | number; accent?: string; sub?: string; style?: StyleProp<ViewStyle> }) => (
  <Card style={[styles.statCard, style as ViewStyle]}>
    <View style={[styles.statIcon, { backgroundColor: `${accent}18` }]}>
      {icon}
    </View>
    <View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub && <Text style={styles.statSub}>{sub}</Text>}
    </View>
  </Card>
);

export const EPCArrow = ({ rating, score, size = 'md' }: { rating: string; score?: string | number; size?: 'sm' | 'md' | 'lg' }) => {
  const heights = { sm: 27, md: 35, lg: 50 };
  const fontSizes = { sm: 13, md: 16, lg: 22 };
  const h = heights[size];
  const fontSize = fontSizes[size];
  const color = COLORS.EPC[rating as keyof typeof COLORS.EPC] || '#999';

  return (
    <View style={styles.epcArrowContainer}>
      <View
        style={[
          styles.epcArrow,
          {
            backgroundColor: color,
            height: h,
            minWidth: h * 1.3,
            borderRadius: 4,
            paddingHorizontal: 10,
          },
        ]}
      >
        <Text style={[styles.epcArrowText, { fontSize }]}>{rating}</Text>
      </View>
      {score != null && (
        <Text style={[styles.epcScore, { fontSize, color }]}>{score}</Text>
      )}
    </View>
  );
};

export const SectionHeader = ({ title, action }: { title: string; action?: React.ReactNode }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle}>{title}</Text>
    {action}
  </View>
);

const styles = StyleSheet.create({
  button: {
    borderRadius: 9,
    fontWeight: '700',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  buttonText: {
    fontWeight: '700',
  },
  card: {
    backgroundColor: 'transparent',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: `${COLORS.LIME}33`,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 9,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  input: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.13)',
    fontSize: 13,
    color: COLORS.WHITE,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logoText: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  statCard: {
    padding: 18,
    flexDirection: 'row',
    gap: 13,
    alignItems: 'center',
  },
  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.WHITE,
    lineHeight: 24,
  },
  statLabel: {
    fontSize: 12,
    color: '#8ba3bc',
    marginTop: 3,
  },
  statSub: {
    fontSize: 11,
    color: '#5a7a9a',
    marginTop: 1,
  },
  epcArrowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  epcArrow: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  epcArrowText: {
    color: COLORS.WHITE,
    fontWeight: '900',
  },
  epcScore: {
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.WHITE,
  },
});
