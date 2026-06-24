import { Stack } from 'expo-router';
import { COLORS } from '../../../src/constants';

export default function JobsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.WHITE,
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: 18,
          color: COLORS.GRAY900,
        },
        headerTintColor: COLORS.NAVY,
        contentStyle: { backgroundColor: COLORS.GRAY50 },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Job Tracking', headerShown: false }} />
      <Stack.Screen name="all" options={{ title: 'Total Jobs', headerBackTitle: 'Jobs' }} />
      <Stack.Screen name="active" options={{ title: 'Active Jobs', headerBackTitle: 'Jobs' }} />
      <Stack.Screen name="[id]" options={{ title: 'Job Details', headerBackTitle: 'Jobs' }} />
      <Stack.Screen name="reports" options={{ title: 'Reports', headerBackTitle: 'Jobs' }} />
    </Stack>
  );
}
