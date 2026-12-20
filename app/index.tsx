import { useCurrentGroup, useCurrentUser } from '@/src/hooks';
import { Redirect } from 'expo-router';
import React from 'react';

export default function Index() {
  const currentUser = useCurrentUser();
  const group = useCurrentGroup();
  return <Redirect href={currentUser && group ? '/(tabs)/dashboard' : '/onboarding'} />;
}
