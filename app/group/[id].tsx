import FormScreen from '@/components/FormScreen';
import { useApp, useGroupMembers, useMyMemberId, useSync, useUserGroups } from '@/src/hooks';
import { callServer } from '@/src/services/supabase';
import { colors, common } from '@/src/theme';
import { confirmAction, showAlert } from '@/src/utils/alerts';
import { goBackOr } from '@/src/utils/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function EditGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, updateGroup, deleteGroup } = useApp();
  const group = state.groups[id];
  const { syncNow } = useSync();
  const members = useGroupMembers(id);
  const myId = useMyMemberId(id);
  const otherGroups = useUserGroups().filter(g => g.id !== id);
  const [name, setName] = useState(group?.name ?? '');
  const [loading, setLoading] = useState(false);

  if (!group) {
    return (
      <View style={common.screen}>
        <Text style={common.emptyText}>This group no longer exists.</Text>
      </View>
    );
  }

  const expenseCount = Object.values(state.expenses).filter(e => e.group_id === id).length;
  const canSave = !!name.trim() && name.trim() !== group.name && !loading;

  const handleSave = async () => {
    setLoading(true);
    const saved = await updateGroup({ ...group, name: name.trim() });
    setLoading(false);
    if (saved) goBackOr('/groups');
  };

  // Others can leave a shared group; only its owner can delete it for everyone
  const leaving = !!group.shared && group.owner_id !== myId;

  const removeFromServer = async (): Promise<boolean> => {
    // Send waiting edits first, so leaving can't throw them away
    await syncNow();
    const reply = await callServer(leaving ? 'leave_group' : 'delete_group', { p_group_id: id });
    if (reply.kind === 'ok') return true;
    showAlert(
      leaving ? "Couldn't leave the group" : "Couldn't delete the group",
      reply.kind === 'refused' ? reply.message : 'Check your connection and try again.'
    );
    return false;
  };

  const handleDelete = () =>
    confirmAction(
      `${leaving ? 'Leave' : 'Delete'} ${group.name}?`,
      leaving
        ? 'The group leaves this phone. Your name and expenses stay for the others.'
        : `This deletes the group, its ${expenseCount} ${expenseCount === 1 ? 'expense' : 'expenses'} and all recorded payments${group.shared ? ' for everyone' : ''}. This can't be undone.`,
      leaving ? 'Leave group' : 'Delete group',
      async () => {
        if (group.shared && !(await removeFromServer())) return;
        const isCurrent = state.currentGroupId === id;
        const nextGroupId = isCurrent ? otherGroups[0]?.id ?? null : state.currentGroupId;
        if (!(await deleteGroup(id, nextGroupId))) return;
        if (router.canDismiss()) router.dismissAll();
        router.replace(nextGroupId ? '/(tabs)/dashboard' : '/onboarding');
      }
    );

  return (
    <FormScreen contentStyle={{ gap: 16 }}>
      <View>
        <Text style={common.label}>Group Name</Text>
        <TextInput
          style={common.input}
          placeholder="Group name" maxLength={100}
          placeholderTextColor={colors.textFaint}
          value={name}
          onChangeText={setName}
          editable={!loading}
        />
        <Text style={common.rowSubtitle}>
          {members.length} {members.length === 1 ? 'member' : 'members'} · {group.currency} (can&apos;t be
          changed)
        </Text>
      </View>
      <TouchableOpacity
        style={[common.button, !canSave && common.buttonDisabled]}
        onPress={handleSave}
        disabled={!canSave}
      >
        <Text style={common.buttonText}>Save</Text>
      </TouchableOpacity>
      <TouchableOpacity style={common.dangerButton} onPress={handleDelete}>
        <Text style={common.dangerButtonText}>{leaving ? 'Leave Group' : 'Delete Group'}</Text>
      </TouchableOpacity>
    </FormScreen>
  );
}
