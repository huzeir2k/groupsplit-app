import CreateGroupForm from '@/components/CreateGroupForm';
import FormScreen from '@/components/FormScreen';
import { useApp, useSync } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import { User } from '@/src/types';
import { generateId } from '@/src/utils/calculations';
import { router } from 'expo-router';
import { showAlert } from '@/src/utils/alerts';
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function OnboardingScreen() {
  const { state, saveCurrentUser } = useApp();
  const { available } = useSync();
  // Someone who set up a user but never finished creating a group resumes at step 2
  const [step, setStep] = useState<'user' | 'group'>(state.currentUser ? 'group' : 'user');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');

  const handleUserSetup = async () => {
    const name = userName.trim();
    if (!name) {
      showAlert('Error', 'Please enter your name');
      return;
    }

    const newUser: User = {
      id: generateId(),
      name,
      email: userEmail.trim() || undefined,
      created_at: new Date().toISOString(),
    };

    if (await saveCurrentUser(newUser)) setStep('group');
  };

  return (
    <SafeAreaView style={styles.container}>
      <FormScreen style={styles.container} contentStyle={styles.scrollContent}>
        <View style={styles.stepIndicator}>
          <View style={[styles.step, step === 'user' && styles.stepActive]} />
          <View style={[styles.step, step === 'group' && styles.stepActive]} />
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>GroupSplit</Text>
          <Text style={styles.subtitle}>
            {step === 'user' ? 'Tell us who you are' : 'Create your first group'}
          </Text>
        </View>

        {step === 'user' ? (
          <View style={styles.form}>
            <View>
              <Text style={common.label}>Your Name</Text>
              <TextInput
                style={common.input}
                placeholder="Enter your name" maxLength={100}
                placeholderTextColor={colors.textFaint}
                value={userName}
                onChangeText={setUserName}
              />
            </View>

            <View>
              <Text style={common.label}>Email (optional)</Text>
              <TextInput
                style={common.input}
                placeholder="Enter your email"
                placeholderTextColor={colors.textFaint}
                value={userEmail}
                onChangeText={setUserEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <TouchableOpacity style={common.button} onPress={handleUserSetup}>
              <Text style={common.buttonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.form}>
            <CreateGroupForm onCreated={() => router.replace('/(tabs)/dashboard')} />
            {available && (
              <TouchableOpacity style={common.secondaryButton} onPress={() => router.push('/join')}>
                <Text style={common.secondaryButtonText}>Join a group or sign in</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </FormScreen>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    marginBottom: 30,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textMuted,
    textAlign: 'center',
  },
  form: {
    gap: 16,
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
    backgroundColor: colors.border,
  },
  stepActive: {
    backgroundColor: colors.primary,
  },
});
