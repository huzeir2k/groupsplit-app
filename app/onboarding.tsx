import { useApp } from '@/src/hooks';
import { Group, Membership, User } from '@/src/types';
import { generateId } from '@/src/utils/calculations';
import React, { useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  header: {
    marginBottom: 30,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  form: {
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: '#f9fafb',
  },
  button: {
    backgroundColor: '#3b82f6',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  divider: {
    marginVertical: 20,
    alignItems: 'center',
  },
  dividerText: {
    color: '#9ca3af',
    fontSize: 14,
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  step: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#e5e7eb',
  },
  stepActive: {
    backgroundColor: '#3b82f6',
  },
  currencySelector: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f9fafb',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  currencySelectorText: {
    fontSize: 16,
    color: '#1f2937',
  },
  modal: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  modalCloseButton: {
    padding: 4,
  },
  modalCloseText: {
    fontSize: 24,
    color: '#6b7280',
  },
  currencyOption: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  currencyOptionText: {
    fontSize: 16,
    color: '#1f2937',
  },
  currencyOptionSelected: {
    backgroundColor: '#f0f9ff',
  },
  currencyOptionTextSelected: {
    color: '#3b82f6',
    fontWeight: '600',
  },
});

interface OnboardingProps {
  onComplete?: () => void;
}

export default function OnboardingScreen({ onComplete }: OnboardingProps) {
  const { state, setCurrentUser, setCurrentGroup, addGroup, addMembership } = useApp();
  const [step, setStep] = useState<'user' | 'group'>(
    'user'
  );
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [groupName, setGroupName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const CURRENCIES = [
    { code: 'USD', symbol: '$', name: 'US Dollar' },
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'GBP', symbol: '£', name: 'British Pound' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
    { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
    { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc' },
    { code: 'CNY', symbol: '¥', name: 'Chinese Yuan' },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { code: 'MXN', symbol: '$', name: 'Mexican Peso' },
  ];

  const handleUserSetup = async () => {
    if (!userName.trim() || !userEmail.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const newUser: User = {
      id: generateId(),
      name: userName,
      email: userEmail,
      created_at: new Date().toISOString(),
    };

    await setCurrentUser(newUser);
    setStep('group');
  };

  const handleGroupCreation = async () => {
    if (!groupName.trim()) {
      Alert.alert('Error', 'Please enter a group name');
      return;
    }

    setLoading(true);
    try {
      const currentUserId = state.currentUser?.id;
      if (!currentUserId) {
        Alert.alert('Error', 'User not set. Please go back.');
        setLoading(false);
        return;
      }

      // Create group
      const newGroup: Group = {
        id: generateId(),
        name: groupName,
        currency,
        owner_id: currentUserId,
        created_at: new Date().toISOString(),
      };

      // Create membership
      const membership: Membership = {
        id: generateId(),
        user_id: currentUserId,
        group_id: newGroup.id,
        role: 'owner',
        joined_at: new Date().toISOString(),
      };

      await addGroup(newGroup);
      await addMembership(membership);
      await setCurrentGroup(newGroup.id);

      onComplete?.();
    } catch (error) {
      Alert.alert('Error', 'Failed to create group. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      {/* Step Indicator */}
      <View style={styles.stepIndicator}>
        <View style={[styles.step, step === 'user' && styles.stepActive]} />
        <View style={[styles.step, step === 'group' && styles.stepActive]} />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>GroupSplit</Text>
        <Text style={styles.subtitle}>
          {step === 'user' ? 'Create your account' : 'Create your first group'}
        </Text>
      </View>

      {/* User Setup Form */}
      {step === 'user' && (
        <View style={styles.form}>
          <View>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your name"
              value={userName}
              onChangeText={setUserName}
              editable={!loading}
            />
          </View>

          <View>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your email"
              value={userEmail}
              onChangeText={setUserEmail}
              keyboardType="email-address"
              editable={!loading}
            />
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={handleUserSetup}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Group Setup Form */}
      {step === 'group' && (
        <View style={styles.form}>
          <View>
            <Text style={styles.label}>Group Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., House Mates, Apartment 4B"
              value={groupName}
              onChangeText={setGroupName}
              editable={!loading}
            />
          </View>

          <View>
            <Text style={styles.label}>Currency</Text>
            <TouchableOpacity
              style={styles.currencySelector}
              onPress={() => setShowCurrencyModal(true)}
            >
              <Text style={styles.currencySelectorText}>
                {CURRENCIES.find(c => c.code === currency)?.code} - {CURRENCIES.find(c => c.code === currency)?.name}
              </Text>
              <Text style={{ fontSize: 18, color: '#9ca3af' }}>▼</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={handleGroupCreation}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Creating...' : 'Create Group'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Currency Picker Modal */}
      <Modal
        visible={showCurrencyModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowCurrencyModal(false)}
      >
        <View style={styles.modal}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Currency</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowCurrencyModal(false)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={CURRENCIES}
              keyExtractor={item => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.currencyOption,
                    currency === item.code && styles.currencyOptionSelected,
                  ]}
                  onPress={() => {
                    setCurrency(item.code);
                    setShowCurrencyModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.currencyOptionText,
                      currency === item.code && styles.currencyOptionTextSelected,
                    ]}
                  >
                    {item.symbol} {item.code} - {item.name}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
