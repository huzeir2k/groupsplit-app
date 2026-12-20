import FormScreen from '@/components/FormScreen';
import SignInForm from '@/components/SignInForm';
import { useApp, useCurrentGroup, useSync } from '@/src/hooks';
import { callServer, Reply } from '@/src/services/supabase';
import { colors, common } from '@/src/theme';
import { Redirect, router } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';

interface Preview {
  error?: string;
  group_id: string;
  name: string;
  already_member: boolean;
  members: { user_id: string; name: string }[];
}

function problemWith(reply: Reply<{ error?: string }>): string | null {
  if (reply.kind === 'ok') return reply.data.error ?? null;
  if (reply.kind === 'refused') return reply.message;
  return 'You need a connection to join a group.';
}

function openDashboard() {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/(tabs)/dashboard');
}

export default function JoinScreen() {
  const { state, setCurrentGroup } = useApp();
  const { available, syncNow } = useSync();
  const currentGroup = useCurrentGroup();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const currentUser = state.currentUser;
  if (!currentUser) return <Redirect href="/onboarding" />;

  if (!available) {
    return (
      <FormScreen>
        <Text style={common.emptyText}>Sharing isn&apos;t set up in this version of the app.</Text>
      </FormScreen>
    );
  }

  if (!state.account) {
    return (
      <FormScreen contentStyle={{ gap: 16 }}>
        <Text style={common.rowSubtitle}>
          Sign in to join a group, or to get back the groups you already share.
        </Text>
        <SignInForm initialEmail={currentUser.email} />
      </FormScreen>
    );
  }

  const run = async (task: () => Promise<string | null>) => {
    setLoading(true);
    setError(await task());
    setLoading(false);
  };

  const openGroup = async (groupId: string): Promise<string | null> => {
    if ((await syncNow()) !== 'synced') {
      return "You've joined, but the group couldn't be downloaded yet. It will appear once you're online.";
    }
    if (await setCurrentGroup(groupId)) openDashboard();
    return null;
  };

  const handleLookUp = () =>
    run(async () => {
      const reply = await callServer<Preview>('preview_invite', { p_code: code });
      const problem = problemWith(reply);
      if (problem || reply.kind !== 'ok') return problem;
      if (reply.data.already_member) return openGroup(reply.data.group_id);
      setPreview(reply.data);
      return null;
    });

  const handleJoin = (userId?: string) =>
    run(async () => {
      const reply = await callServer<{ error?: string; group_id: string }>(
        'join_group',
        userId ? { p_code: code, p_user_id: userId } : { p_code: code, p_name: currentUser.name }
      );
      const problem = problemWith(reply);
      if (problem || reply.kind !== 'ok') return problem;
      return openGroup(reply.data.group_id);
    });

  if (preview) {
    return (
      <FormScreen contentStyle={{ gap: 12 }}>
        <Text style={common.headerTitle}>{preview.name}</Text>
        {preview.members.length > 0 && (
          <Text style={common.rowSubtitle}>
            Are you already on the list? Pick your name to keep your balance.
          </Text>
        )}
        {preview.members.map(member => (
          <TouchableOpacity
            key={member.user_id}
            style={common.secondaryButton}
            onPress={() => handleJoin(member.user_id)}
            disabled={loading}
          >
            <Text style={common.secondaryButtonText}>I&apos;m {member.name}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[common.button, loading && common.buttonDisabled]}
          onPress={() => handleJoin()}
          disabled={loading}
        >
          <Text style={common.buttonText}>Join as someone new ({currentUser.name})</Text>
        </TouchableOpacity>
        {error ? <Text style={common.fieldError}>{error}</Text> : null}
        <TouchableOpacity
          onPress={() => {
            setPreview(null);
            setError(null);
          }}
          disabled={loading}
        >
          <Text style={common.link}>Use a different code</Text>
        </TouchableOpacity>
      </FormScreen>
    );
  }

  const canLookUp = code.replace(/[^A-Za-z0-9]/g, '').length === 8 && !loading;

  return (
    <FormScreen contentStyle={{ gap: 16 }}>
      <View>
        <Text style={common.label}>Invite Code</Text>
        <TextInput
          style={common.input}
          placeholder="8-character code"
          placeholderTextColor={colors.textFaint}
          value={code}
          onChangeText={text => setCode(text.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          editable={!loading}
        />
        {error ? <Text style={common.fieldError}>{error}</Text> : null}
      </View>
      <TouchableOpacity
        style={[common.button, !canLookUp && common.buttonDisabled]}
        onPress={handleLookUp}
        disabled={!canLookUp}
      >
        <Text style={common.buttonText}>{loading ? 'Please wait...' : 'Continue'}</Text>
      </TouchableOpacity>
      {currentGroup && (
        <TouchableOpacity style={common.secondaryButton} onPress={openDashboard}>
          <Text style={common.secondaryButtonText}>Go to {currentGroup.name}</Text>
        </TouchableOpacity>
      )}
    </FormScreen>
  );
}
