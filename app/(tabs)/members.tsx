import FormScreen from '@/components/FormScreen';
import ScreenHeader from '@/components/ScreenHeader';
import ShareGroup from '@/components/ShareGroup';
import {
  useApp,
  useCurrentGroup,
  useGroupExpenses,
  useGroupMembers,
  useGroupMemberships,
  useGroupTransactions,
  useMyMemberId,
  useSync,
} from '@/src/hooks';
import { callServer } from '@/src/services/supabase';
import { colors, common } from '@/src/theme';
import { Membership, User } from '@/src/types';
import { generateId } from '@/src/utils/calculations';
import { showAlert, confirmAction } from '@/src/utils/alerts';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function MembersScreen() {
  const { state, addMember, removeMembership } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const memberships = useGroupMemberships();
  const expenses = useGroupExpenses();
  const transactions = useGroupTransactions();
  const { available, syncNow } = useSync();
  const myId = useMyMemberId();
  const currentUser = state.currentUser;

  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(false);
  const [accessRemovals, setAccessRemovals] = useState(0);

  if (!group || !currentUser) {
    return (
      <View style={common.screen}>
        <ScreenHeader title="Members" />
        <Text style={common.emptyText}>No group selected</Text>
      </View>
    );
  }

  const handleAddMember = async () => {
    const name = newName.trim();
    if (!name) return;

    if (members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
      showAlert('Already added', `${name} is already in this group.`);
      return;
    }

    const now = new Date().toISOString();
    const user: User = { id: generateId(), name, is_offline: true, created_at: now };
    const membership: Membership = {
      id: generateId(),
      user_id: user.id,
      group_id: group.id,
      role: 'member',
      joined_at: now,
    };

    setLoading(true);
    if (await addMember(user, membership)) setNewName('');
    setLoading(false);
  };

  const isInvolved = (userId: string) => {
    const groupExpenseIds = new Set(expenses.map(e => e.id));
    return (
      expenses.some(e => e.paid_by === userId) ||
      Object.values(state.splits).some(s => s.user_id === userId && groupExpenseIds.has(s.expense_id)) ||
      transactions.some(t => t.user_id === userId || t.to_user_id === userId)
    );
  };

  const handleRemove = (member: User) => {
    if (isInvolved(member.id)) {
      showAlert(
        "Can't remove member",
        `${member.name} is part of existing expenses or payments. Delete or undo those first.`
      );
      return;
    }
    const membership = memberships.find(m => m.user_id === member.id);
    if (!membership) return;

    confirmAction('Remove member', `Remove ${member.name} from ${group.name}?`, 'Remove', () =>
      removeMembership(membership.id)
    );
  };

  const iAmOwner = !!myId && group.owner_id === myId;

  const handleRemoveAccess = (member: User) =>
    confirmAction(
      'Remove access?',
      `${member.name} will no longer see or change this group, and the current invite code stops working. Their name and expenses stay.`,
      'Remove access',
      async () => {
        const reply = await callServer('remove_access', { p_group_id: group.id, p_user_id: member.id });
        if (reply.kind === 'ok') {
          setAccessRemovals(n => n + 1);
          await syncNow();
        } else {
          showAlert(
            "Couldn't remove access",
            reply.kind === 'refused' ? reply.message : 'Check your connection and try again.'
          );
        }
      }
    );

  return (
    <View style={common.screen}>
      <ScreenHeader title="Members" subtitle={`${members.length} in ${group.name}`} />

      <FormScreen>
        <View style={common.card}>
          {members.map((member, index) => {
            const isMe = member.id === myId;
            const usesApp = !!group.shared && !isMe && !member.is_offline;
            return (
              <View key={member.id} style={[common.row, index === members.length - 1 && common.rowLast]}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={common.rowTitle}>
                    {member.name}
                    {isMe ? ' (you)' : ''}
                  </Text>
                  {isMe && (state.account?.email ?? currentUser.email) ? (
                    <Text style={common.rowSubtitle}>{state.account?.email ?? currentUser.email}</Text>
                  ) : usesApp ? (
                    <Text style={common.rowSubtitle}>Uses the app</Text>
                  ) : member.is_offline ? (
                    <Text style={common.rowSubtitle}>Added by name</Text>
                  ) : null}
                </View>
                {isMe && (
                  <TouchableOpacity onPress={() => router.push('/profile')} hitSlop={10}>
                    <Text style={styles.editText}>Edit</Text>
                  </TouchableOpacity>
                )}
                {usesApp && iAmOwner && (
                  <TouchableOpacity onPress={() => handleRemoveAccess(member)} hitSlop={10}>
                    <Text style={styles.removeText}>Remove access</Text>
                  </TouchableOpacity>
                )}
                {!isMe && member.is_offline && (
                  <TouchableOpacity onPress={() => handleRemove(member)} hitSlop={10}>
                    <Text style={styles.removeText}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>

        <Text style={common.sectionTitle}>Add a member</Text>
        <Text style={[common.rowSubtitle, { marginBottom: 10 }]}>
          Add the people you share costs with. They don&apos;t need the app.
        </Text>
        <View style={styles.addRow}>
          <TextInput
            style={[common.input, { flex: 1, minWidth: 0 }]}
            placeholder="Name" maxLength={100}
            placeholderTextColor={colors.textFaint}
            value={newName}
            onChangeText={setNewName}
            onSubmitEditing={handleAddMember}
            returnKeyType="done"
            editable={!loading}
          />
          <TouchableOpacity
            style={[common.button, styles.addButton, (!newName.trim() || loading) && common.buttonDisabled]}
            onPress={handleAddMember}
            disabled={!newName.trim() || loading}
          >
            <Text style={common.buttonText}>Add</Text>
          </TouchableOpacity>
        </View>
        {/* Removing access cancels the code, so stop showing it */}
        <ShareGroup key={`${group.id}:${accessRemovals}`} group={group} />
        {available && (
          <TouchableOpacity style={{ marginTop: 24 }} onPress={() => router.push('/account')}>
            <Text style={common.link}>
              {state.account ? `Account: ${state.account.email}` : 'Sign in to share groups'}
            </Text>
          </TouchableOpacity>
        )}
      </FormScreen>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  editText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  removeText: {
    color: colors.negative,
    fontSize: 14,
    fontWeight: '600',
  },
  addRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addButton: {
    paddingHorizontal: 20,
  },
});
