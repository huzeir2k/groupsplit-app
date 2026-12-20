import FormScreen from '@/components/FormScreen';
import SignInForm from '@/components/SignInForm';
import { useApp, useSync } from '@/src/hooks';
import { common } from '@/src/theme';
import { confirmAction } from '@/src/utils/alerts';
import { goBackOr } from '@/src/utils/navigation';
import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

export default function AccountScreen() {
  const { state } = useApp();
  const { available, lastResult, signOut } = useSync();
  const account = state.account;

  if (!available) {
    return (
      <FormScreen>
        <Text style={common.emptyText}>Sharing isn&apos;t set up in this version of the app.</Text>
      </FormScreen>
    );
  }

  if (!account || lastResult === 'signed_out') {
    return (
      <FormScreen contentStyle={{ gap: 16 }}>
        <Text style={common.rowSubtitle}>
          You only need an account to share groups. Groups on this phone work without one.
        </Text>
        <SignInForm initialEmail={account?.email ?? state.currentUser?.email} />
      </FormScreen>
    );
  }

  const unsent = state.outbox.length;

  const handleSignOut = () =>
    confirmAction(
      'Sign out?',
      (unsent > 0
        ? `${unsent} ${unsent === 1 ? "change hasn't" : "changes haven't"} synced yet and will be lost. `
        : '') + 'Shared groups leave this phone and come back when you sign in. Other groups stay.',
      'Sign out',
      async () => {
        await signOut();
        goBackOr('/');
      }
    );

  return (
    <FormScreen contentStyle={{ gap: 16 }}>
      <Text style={common.rowTitle}>Signed in as {account.email}</Text>
      <TouchableOpacity style={common.dangerButton} onPress={handleSignOut}>
        <Text style={common.dangerButtonText}>Sign Out</Text>
      </TouchableOpacity>
    </FormScreen>
  );
}
