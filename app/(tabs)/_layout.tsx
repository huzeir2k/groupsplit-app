import { useCurrentGroup, useCurrentUser } from '@/src/hooks';
import { colors } from '@/src/theme';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { Platform } from 'react-native';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IconName) {
  // eslint-disable-next-line react/display-name
  return ({ color, size }: { color: string; size: number }) => (
    <Ionicons name={name} size={size} color={color} />
  );
}

export default function TabsLayout() {
  const currentUser = useCurrentUser();
  const group = useCurrentGroup();

  // Covers opening a tab's URL directly before setup is finished
  if (!currentUser || !group) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          borderTopColor: colors.border,
          // Browsers draw the labels taller and clip them at the default height
          ...(Platform.OS === 'web' ? { height: 60 } : null),
        },
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses', tabBarIcon: tabIcon('receipt') }} />
      <Tabs.Screen name="add-expense" options={{ title: 'Add', tabBarIcon: tabIcon('add-circle') }} />
      <Tabs.Screen name="members" options={{ title: 'Members', tabBarIcon: tabIcon('people') }} />
    </Tabs>
  );
}
