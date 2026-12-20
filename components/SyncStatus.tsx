import { useApp, useSync } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { Group } from '@/src/types';
import { confirmAction } from '@/src/utils/alerts';
import { isUpload, OutboxItem } from '@/src/utils/changes';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/** One line saying whether a shared group is up to date, plus any refused changes. */
export default function SyncStatus({ group }: { group: Group }) {
  const { state } = useApp();
  const { lastResult, retry, discard } = useSync();
  if (!group.shared) return null;

  const items = state.outbox.filter(i => i.groupId === group.id);
  const refused = items.filter(i => i.error);

  if (lastResult === 'signed_out') {
    return (
      <TouchableOpacity onPress={() => router.push('/account')}>
        <Text style={[styles.line, { color: colors.negative }]}>Sign in again to sync</Text>
      </TouchableOpacity>
    );
  }

  const confirmDiscard = (item: OutboxItem) =>
    confirmAction(
      'Discard change?',
      isUpload(item)
        ? 'The group stays on this phone but stops being shared.'
        : 'This change will be undone on this phone.',
      'Discard',
      () => discard(item)
    );

  const summary =
    items.length > refused.length
      ? 'Waiting to sync'
      : refused.length > 0
        ? null
        : lastResult === 'unreachable'
          ? 'Offline. Showing the last saved version.'
          : lastResult === 'synced'
            ? 'Synced'
            : 'Syncing...';

  return (
    <View style={styles.box}>
      {summary && <Text style={styles.line}>{summary}</Text>}
      {refused.map(item => (
        <View key={item.id} style={[common.card, styles.refused]}>
          <Text style={styles.refusedTitle}>Couldn&apos;t sync a change</Text>
          <Text style={common.rowSubtitle}>{item.error}</Text>
          <View style={styles.actions}>
            <TouchableOpacity onPress={() => retry(item)} hitSlop={10}>
              <Text style={common.link}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => confirmDiscard(item)} hitSlop={10}>
              <Text style={[common.link, { color: colors.negative }]}>Discard</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginBottom: 12,
    gap: 8,
  },
  line: {
    fontSize: 13,
    color: colors.textMuted,
  },
  refused: {
    marginBottom: 0,
    borderColor: colors.negative,
  },
  refusedTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.negative,
  },
  actions: {
    flexDirection: 'row',
    gap: 24,
    marginTop: 10,
  },
});
