import LoadGate from '@/components/LoadGate';
import { AppProvider } from '@/src/context/AppContext';
import { SyncProvider } from '@/src/context/SyncContext';
import { colors } from '@/src/theme';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../global.css';

export default function RootLayout() {
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <SyncProvider>
        <LoadGate>
          <Stack
            screenOptions={{
              headerShown: false,
              headerTintColor: colors.primary,
              headerTitleStyle: { color: colors.text },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="expense/[id]"
              options={{ headerShown: true, title: 'Edit Expense' }}
            />
            <Stack.Screen
              name="settle-up"
              options={{ headerShown: true, title: 'Settle Up', presentation: 'modal' }}
            />
            <Stack.Screen
              name="group/[id]"
              options={{ headerShown: true, title: 'Edit Group', presentation: 'modal' }}
            />
            <Stack.Screen
              name="profile"
              options={{ headerShown: true, title: 'Your Profile', presentation: 'modal' }}
            />
            <Stack.Screen
              name="account"
              options={{ headerShown: true, title: 'Account', presentation: 'modal' }}
            />
            <Stack.Screen
              name="join"
              options={{ headerShown: true, title: 'Join a Group', presentation: 'modal' }}
            />
            <Stack.Screen
              name="payment"
              options={{ headerShown: true, title: 'Record Payment', presentation: 'modal' }}
            />
            <Stack.Screen
              name="groups"
              options={{ headerShown: true, title: 'Your Groups', presentation: 'modal' }}
            />
          </Stack>
        </LoadGate>
      </SyncProvider>
    </AppProvider>
  );
}
