import ScreenHeader from '@/components/ScreenHeader';
import {
  useApp,
  useCurrentGroup,
  useGroupExpenses,
  useGroupMembers,
  useGroupMemberships,
  useGroupTransactions,
} from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { Membership, User } from '@/src/types';
import { generateId } from '@/src/utils/calculations';
import { showAlert, confirmAction } from '@/src/utils/alerts';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function MembersScreen() {
  const { state, addMember, removeMembership } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const memberships = useGroupMemberships();
  const expenses = useGroupExpenses();
  const transactions = useGroupTransactions();
  const currentUser = state.currentUser;

  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(false);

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

  return (
    <View style={common.screen}>
      <ScreenHeader title="Members" subtitle={`${members.length} in ${group.name}`} />

      <ScrollView contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
        <View style={common.card}>
          {members.map((member, index) => {
            const isMe = member.id === currentUser.id;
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
                  {member.email ? (
                    <Text style={common.rowSubtitle}>{member.email}</Text>
                  ) : member.is_offline ? (
                    <Text style={common.rowSubtitle}>Added by name</Text>
                  ) : null}
                </View>
                {isMe && (
                  <TouchableOpacity onPress={() => router.push('/profile')} hitSlop={10}>
                    <Text style={styles.editText}>Edit</Text>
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
            style={[common.input, { flex: 1 }]}
            placeholder="Name"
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
      </ScrollView>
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
    marginRight: 12,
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
