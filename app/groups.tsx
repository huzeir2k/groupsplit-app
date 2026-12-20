import CreateGroupForm from '@/components/CreateGroupForm';
import { useApp, useUserGroups } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { goBackOr } from '@/src/utils/navigation';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

export default function GroupsScreen() {
  const { state, setCurrentGroup } = useApp();
  const groups = useUserGroups();

  const memberCount = (groupId: string) =>
    Object.values(state.memberships).filter(m => m.group_id === groupId).length;

  const selectGroup = async (groupId: string) => {
    if (await setCurrentGroup(groupId)) goBackOr('/(tabs)/dashboard');
  };

  return (
    <ScrollView style={common.screen} contentContainerStyle={common.content} keyboardShouldPersistTaps="handled">
      <View style={common.card}>
        {groups.map((group, index) => {
          const isCurrent = group.id === state.currentGroupId;
          const count = memberCount(group.id);
          return (
            <TouchableOpacity
              key={group.id}
              style={[common.row, index === groups.length - 1 && common.rowLast]}
              onPress={() => selectGroup(group.id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={[common.rowTitle, isCurrent && { color: colors.primary }]}>{group.name}</Text>
                <Text style={common.rowSubtitle}>
                  {count} {count === 1 ? 'member' : 'members'} · {group.currency}
                </Text>
              </View>
              {isCurrent && <Text style={{ fontSize: 18, color: colors.primary }}>✓</Text>}
              <TouchableOpacity
                style={{ marginLeft: 16 }}
                onPress={() => router.push({ pathname: '/group/[id]', params: { id: group.id } })}
                hitSlop={10}
                accessibilityLabel={`Edit ${group.name}`}
              >
                <Text style={{ color: colors.primary, fontWeight: '600' }}>Edit</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={common.sectionTitle}>New group</Text>
      <CreateGroupForm submitLabel="Create and switch" onCreated={() => goBackOr('/(tabs)/dashboard')} />
    </ScrollView>
  );
}
