import SelectField from '@/components/SelectField';
import { useApp } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { Group, Membership } from '@/src/types';
import { generateId } from '@/src/utils/calculations';
import { CURRENCIES, Currency } from '@/src/utils/currencies';
import { showAlert } from '@/src/utils/alerts';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

interface CreateGroupFormProps {
  submitLabel?: string;
  onCreated: (group: Group) => void;
}

/**
 * Creates a group owned by the current user and makes it the current group.
 */
export default function CreateGroupForm({ submitLabel = 'Create Group', onCreated }: CreateGroupFormProps) {
  const { state, createGroup } = useApp();
  const [groupName, setGroupName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    const name = groupName.trim();
    if (!name) {
      showAlert('Error', 'Please enter a group name');
      return;
    }
    const currentUserId = state.currentUser?.id;
    if (!currentUserId) {
      showAlert('Error', 'No user set up yet.');
      return;
    }

    const now = new Date().toISOString();
    const group: Group = {
      id: generateId(),
      name,
      currency,
      owner_id: currentUserId,
      created_at: now,
    };
    const membership: Membership = {
      id: generateId(),
      user_id: currentUserId,
      group_id: group.id,
      role: 'owner',
      joined_at: now,
    };

    setLoading(true);
    const saved = await createGroup(group, membership);
    setLoading(false);
    if (saved) {
      setGroupName('');
      onCreated(group);
    }
  };

  return (
    <View style={styles.form}>
      <View>
        <Text style={common.label}>Group Name</Text>
        <TextInput
          style={common.input}
          placeholder="e.g., House Mates, Apartment 4B" maxLength={100}
          placeholderTextColor={colors.textFaint}
          value={groupName}
          onChangeText={setGroupName}
          editable={!loading}
        />
      </View>

      <SelectField<Currency>
        label="Currency"
        placeholder="Select a currency"
        pickerTitle="Select Currency"
        items={CURRENCIES}
        keyOf={c => c.code}
        labelOf={c => `${c.code} - ${c.name}`}
        selectedKey={currency}
        onSelect={c => setCurrency(c.code)}
        disabled={loading}
      />

      <TouchableOpacity
        style={[common.button, loading && common.buttonDisabled]}
        onPress={handleCreate}
        disabled={loading}
      >
        <Text style={common.buttonText}>{loading ? 'Creating...' : submitLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
});
