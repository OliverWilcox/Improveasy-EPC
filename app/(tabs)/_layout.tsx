import { Tabs, useRouter, usePathname } from "expo-router";
import {
  TouchableOpacity,
  View,
  Text,
  StyleSheet,
  Platform,
  PixelRatio,
} from "react-native";
import { useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CommonActions, useRoute } from "@react-navigation/native";
import { COLORS } from "../../src/constants";
import { Icons } from "../../src/components/Icons";
import { useAuth } from "../../src/context/AuthContext";

function BackButton() {
  const router = useRouter();
  const route = useRoute();
  const from = (route.params as any)?.from;
  const dest = from === 'index' ? '/(tabs)/' : from ? `/(tabs)/${from}` : '/(tabs)/more';
  return (
    <TouchableOpacity
      onPress={() => router.navigate(dest as any)}
      activeOpacity={0.7}
      style={bs.btn}
    >
      <View style={bs.circle}>
        <Icons.arrowl color={COLORS.WHITE} size={15} />
      </View>
    </TouchableOpacity>
  );
}

const ADMIN_SUBPATHS = [
  "admin-users",
  "admin-jobs",
  "admin-approvals",
  "admin-analytics",
  "admin-commission",
  "admin-pricing",
  "admin-logs",
  "admin-bookings",
  "admin-tickets",
  "support-tickets",
  "messages",
  "account-settings",
  "notifications",
  "privacy",
  "guide",
];

// The 5 routes that appear as visible tabs (by name)
const VISIBLE_TAB_NAMES = ["index", "epc", "jobs", "referrer-code", "more"];

function CustomTabBar({ state, descriptors, navigation }: any) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const isAdminSub = ADMIN_SUBPATHS.some((p) => pathname.includes(p));
  const lastRealIdxRef = useRef(state.index);
  if (!isAdminSub) lastRealIdxRef.current = state.index;
  const displayIndex = isAdminSub ? lastRealIdxRef.current : state.index;

  const visibleRoutes = state.routes.filter((r: any) =>
    VISIBLE_TAB_NAMES.includes(r.name),
  );

  return (
    <View style={[bs.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {visibleRoutes.map((route: any) => {
        const globalIndex = state.routes.findIndex(
          (r: any) => r.key === route.key,
        );
        const { options } = descriptors[route.key];
        const label = options.tabBarLabel ?? options.title ?? route.name;
        const isFocused = displayIndex === globalIndex;
        const color = isFocused ? COLORS.LIME : COLORS.GRAY400;

        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!event.defaultPrevented) {
            if (!isFocused || isAdminSub) {
              navigation.dispatch({
                ...CommonActions.navigate({ name: route.name, merge: true }),
                target: state.key,
              });
            }
          }
        };

        return (
          <TouchableOpacity
            key={route.key}
            style={bs.tab}
            onPress={onPress}
            activeOpacity={0.7}
          >
            {options.tabBarIcon?.({ color, size: 24, focused: isFocused })}
            <Text style={[bs.label, { color }]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const bs = StyleSheet.create({
  btn: { marginLeft: 12 },
  circle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.25)",
    justifyContent: "center",
    alignItems: "center",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.NAVY,
    paddingTop: 16,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: `${COLORS.LIME}33`,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  label: {
    fontSize: 10,
    fontWeight: "600",
  },
});

const EXTRA_HEADER_BOTTOM = 8;

export default function TabLayout() {
  const { user, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const isAdmin = user?.role === "admin";
  const isPending = profile?.status === "pending";

  // Match React Navigation's getDefaultHeaderHeight formula exactly, then add extra bottom space
  const hasDynamicIsland = Platform.OS === "ios" && insets.top > 50;
  const statusBarH = hasDynamicIsland
    ? insets.top - (5 + 1 / PixelRatio.get())
    : insets.top;
  const headerHeight = statusBarH + 44 + EXTRA_HEADER_BOTTOM;

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.NAVY,
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: `${COLORS.LIME}33`,
          height: headerHeight,
        },
        headerTitleStyle: {
          fontWeight: "800",
          fontSize: 18,
          color: COLORS.WHITE,
        },
        headerTintColor: COLORS.WHITE,
        headerTitleContainerStyle: { paddingBottom: EXTRA_HEADER_BOTTOM },
        headerLeftContainerStyle: { paddingBottom: EXTRA_HEADER_BOTTOM },
        headerRightContainerStyle: { paddingBottom: EXTRA_HEADER_BOTTOM },
      }}
    >
      {/* ── Dashboard ── */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, size }) => (
            <Icons.home color={color} size={size} />
          ),
        }}
      />

      {/* ── Register Property ── */}
      <Tabs.Screen
        name="epc"
        options={{
          title: "Register Property",
          tabBarLabel: "Register",
          tabBarIcon: ({ color, size }) => (
            <Icons.zap color={color} size={size} />
          ),
          href: isPending ? null : undefined,
        }}
      />

      {/* ── Jobs ── */}
      <Tabs.Screen
        name="jobs"
        options={{
          title: "Job Tracking",
          tabBarLabel: "Jobs",
          tabBarIcon: ({ color, size }) => (
            <Icons.clip color={color} size={size} />
          ),
          href: isPending ? null : undefined,
        }}
      />

      {/* ── Commissions (referrer code) ── */}
      <Tabs.Screen
        name="referrer-code"
        options={{
          title: "Commissions",
          tabBarLabel: "Earnings",
          tabBarIcon: ({ color, size }) => (
            <Icons.dollar color={color} size={size} />
          ),
          href: isPending ? null : undefined,
        }}
      />

      {/* ── Admin screens: back to dashboard ── */}
      <Tabs.Screen
        name="admin-users"
        options={{
          title: "Manage Users",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-jobs"
        options={{
          title: "All Jobs",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-approvals"
        options={{
          title: "Pending Approvals",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-analytics"
        options={{
          title: "Analytics",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-commission"
        options={{
          title: "Commission",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-pricing"
        options={{
          title: "Pricing & Measures",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />

      {/* ── Admin screens: back to account ── */}
      <Tabs.Screen
        name="admin-logs"
        options={{
          title: "Activity Logs",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-bookings"
        options={{
          title: "Bookings",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="admin-tickets"
        options={{
          title: "Support Tickets",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />

      {/* ── Always hidden ── */}
      <Tabs.Screen name="reports" options={{ title: "Reports", href: null }} />
      <Tabs.Screen
        name="account-settings"
        options={{
          title: "Account Settings",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifications",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="privacy"
        options={{
          title: "Privacy & Security",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{ href: null, headerShown: false }}
      />
      <Tabs.Screen
        name="support-tickets"
        options={{ href: null, headerShown: false }}
      />
      <Tabs.Screen
        name="guide"
        options={{
          title: "How to Use",
          href: null,
          headerLeft: () => <BackButton />,
        }}
      />

      {/* ── Account (formerly More) ── */}
      <Tabs.Screen
        name="more"
        options={{
          title: isAdmin ? "Admin" : "My Account",
          tabBarLabel: isAdmin ? "Admin" : "Account",
          tabBarIcon: ({ color, size }) => (
            <Icons.menu color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
