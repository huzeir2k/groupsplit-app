import { useApp } from '@/src/hooks';
import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import OnboardingScreen from './onboarding';

export default function Index() {
  const { state } = useApp();

  // Show loading while app initializes
  if (state.isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    );
  }

  // If user is set and has a group, go to tabs
  if (state.currentUser && state.currentGroupId) {
    return <Redirect href="/(tabs)/dashboard" />;
  }

  // Show onboarding
  return <OnboardingScreen onComplete={() => {}} />;
}
