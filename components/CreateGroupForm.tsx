import PickerModal from '@/components/PickerModal';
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
  const { state, addGroup, addMembership, setCurrentGroup } = useApp();
  const [groupName, setGroupName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const selected = CURRENCIES.find(c => c.code === currency);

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

    setLoading(true);
    try {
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

      await addGroup(group);
      await addMembership(membership);
      await setCurrentGroup(group.id);
      setGroupName('');
      onCreated(group);
    } catch (error) {
      showAlert('Error', 'Failed to create group. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.form}>
      <View>
        <Text style={common.label}>Group Name</Text>
        <TextInput
          style={common.input}
          placeholder="e.g., House Mates, Apartment 4B"
          placeholderTextColor={colors.textFaint}
          value={groupName}
          onChangeText={setGroupName}
          editable={!loading}
        />
      </View>

      <View>
        <Text style={common.label}>Currency</Text>
        <TouchableOpacity style={styles.selector} onPress={() => setShowCurrencyModal(true)}>
          <Text style={styles.selectorText}>
            {selected ? `${selected.code} - ${selected.name}` : currency}
          </Text>
          <Text style={{ fontSize: 14, color: colors.textFaint }}>▼</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[common.button, loading && common.buttonDisabled]}
        onPress={handleCreate}
        disabled={loading}
      >
        <Text style={common.buttonText}>{loading ? 'Creating...' : submitLabel}</Text>
      </TouchableOpacity>

      <PickerModal<Currency>
        visible={showCurrencyModal}
        title="Select Currency"
        items={CURRENCIES}
        keyOf={c => c.code}
        labelOf={c => `${c.symbol} ${c.code} - ${c.name}`}
        selectedKey={currency}
        onSelect={c => setCurrency(c.code)}
        onClose={() => setShowCurrencyModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  selector: {
    ...StyleSheet.flatten(common.input),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectorText: {
    fontSize: 16,
    color: colors.text,
  },
});
