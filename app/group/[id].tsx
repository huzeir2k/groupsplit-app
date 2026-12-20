import { useApp, useGroupMembers, useUserGroups } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { confirmAction } from '@/src/utils/alerts';
import { goBackOr } from '@/src/utils/navigation';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function EditGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, updateGroup, deleteGroup } = useApp();
  const group = state.groups[id];
  const members = useGroupMembers(id);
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

  const handleDelete = () =>
    confirmAction(
      `Delete ${group.name}?`,
      `This deletes the group, its ${expenseCount} ${expenseCount === 1 ? 'expense' : 'expenses'} and all recorded payments. This can't be undone.`,
      'Delete group',
      async () => {
        const isCurrent = state.currentGroupId === id;
        const nextGroupId = isCurrent ? otherGroups[0]?.id ?? null : state.currentGroupId;
        if (!(await deleteGroup(id, nextGroupId))) return;
        if (router.canDismiss()) router.dismissAll();
        router.replace(nextGroupId ? '/(tabs)/dashboard' : '/onboarding');
      }
    );

  return (
    <ScrollView
      style={common.screen}
      contentContainerStyle={[common.content, { gap: 16 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View>
        <Text style={common.label}>Group Name</Text>
        <TextInput
          style={common.input}
          placeholder="Group name"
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
        <Text style={common.dangerButtonText}>Delete Group</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
