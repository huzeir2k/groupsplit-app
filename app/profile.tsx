import { useApp } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { goBackOr } from '@/src/utils/navigation';
import { Redirect } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function ProfileScreen() {
  const { state, saveCurrentUser } = useApp();
  const currentUser = state.currentUser;
  const [name, setName] = useState(currentUser?.name ?? '');
  const [loading, setLoading] = useState(false);

  if (!currentUser) return <Redirect href="/onboarding" />;

  const canSave = !!name.trim() && name.trim() !== currentUser.name && !loading;

  const handleSave = async () => {
    setLoading(true);
    const saved = await saveCurrentUser({ ...currentUser, name: name.trim() });
    setLoading(false);
    if (saved) goBackOr('/(tabs)/members');
  };

  return (
    <ScrollView
      style={common.screen}
      contentContainerStyle={[common.content, { gap: 16 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View>
        <Text style={common.label}>Your Name</Text>
        <TextInput
          style={common.input}
          placeholder="Your name"
          placeholderTextColor={colors.textFaint}
          value={name}
          onChangeText={setName}
          editable={!loading}
        />
      </View>
      <TouchableOpacity
        style={[common.button, !canSave && common.buttonDisabled]}
        onPress={handleSave}
        disabled={!canSave}
      >
        <Text style={common.buttonText}>Save</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
