import { useApp, useSync } from '@/src/hooks';
import { callServer } from '@/src/services/supabase';
import { colors, common } from '@/src/theme';
import { Group } from '@/src/types';
import { formatDate } from '@/src/utils/dates';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Invite {
  code: string;
  expires_at: string;
}

const canOpenShareSheet =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && !!navigator.share);

/** Turns a local group into a shared one, and hands out invite codes. */
export default function ShareGroup({ group }: { group: Group }) {
  const { state, shareGroup } = useApp();
  const { available, syncNow } = useSync();
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!available) return null;

  const uploading = state.outbox.some(i => i.groupId === group.id && i.change.put?.memberships && i.change.put.groups);

  const run = async (task: () => Promise<string | null>) => {
    setLoading(true);
    setError(await task());
    setLoading(false);
  };

  const getCode = async (): Promise<string | null> => {
    const reply = await callServer<Invite>('create_invite', { p_group_id: group.id });
    if (reply.kind === 'ok') {
      setInvite(reply.data);
      setCopied(false);
      return null;
    }
    return reply.kind === 'refused' ? reply.message : 'You need a connection to get a code.';
  };

  const handleShare = () => {
    if (!state.account) {
      router.push('/account');
      return;
    }
    run(async () => {
      if (!(await shareGroup(group.id))) return null;
      return (await syncNow()) === 'synced'
        ? getCode()
        : 'The group will be shared once you have a connection.';
    });
  };

  const handleRevoke = () =>
    run(async () => {
      const reply = await callServer('revoke_invite', { p_group_id: group.id });
      if (reply.kind !== 'ok') return "Couldn't turn the code off. Check your connection.";
      setInvite(null);
      return null;
    });

  const handleSend = async () => {
    if (!invite) return;
    try {
      await Share.share({
        message: `Join "${group.name}" on GroupSplit with the code ${invite.code}`,
      });
    } catch {
      // Closing the share sheet counts as an error in browsers
    }
  };

  return (
    <View style={styles.box}>
      <Text style={common.sectionTitle}>{group.shared ? 'Invite people' : 'Share this group'}</Text>
      {!group.shared && (
        <Text style={[common.rowSubtitle, styles.text]}>
          Everyone with the app sees and edits the same expenses from their own phone.
          {state.account ? '' : ' You need to sign in first.'}
        </Text>
      )}

      {invite && (
        <View style={[common.card, styles.invite]}>
          <Text style={styles.code} selectable>
            {invite.code}
          </Text>
          <Text style={common.rowSubtitle}>
            Anyone with this code can join until {formatDate(invite.expires_at)}.
          </Text>
          <View style={styles.actions}>
            <TouchableOpacity
              onPress={async () => setCopied(await Clipboard.setStringAsync(invite.code))}
              hitSlop={10}
            >
              <Text style={common.link}>{copied ? 'Copied' : 'Copy'}</Text>
            </TouchableOpacity>
            {canOpenShareSheet && (
              <TouchableOpacity onPress={handleSend} hitSlop={10}>
                <Text style={common.link}>Send</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={handleRevoke} disabled={loading} hitSlop={10}>
              <Text style={[common.link, { color: colors.negative }]}>Turn off</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <TouchableOpacity
        style={[common.secondaryButton, (loading || uploading) && { opacity: 0.5 }]}
        onPress={group.shared ? () => run(getCode) : handleShare}
        disabled={loading || uploading}
      >
        <Text style={common.secondaryButtonText}>
          {loading
            ? 'Please wait...'
            : uploading
              ? 'Waiting to upload'
              : !group.shared
                ? 'Share group'
                : invite
                  ? 'Replace with a new code'
                  : 'Get an invite code'}
        </Text>
      </TouchableOpacity>
      {error ? <Text style={common.fieldError}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 24,
  },
  text: {
    marginBottom: 12,
  },
  invite: {
    alignItems: 'center',
  },
  code: {
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 4,
    color: colors.text,
    marginBottom: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 14,
  },
});
