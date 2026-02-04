import { useApp, useCurrentGroup, useGroupMembers } from '@/src/hooks';
import { Invite } from '@/src/types';
import { generateId, generateInviteCode } from '@/src/utils/calculations';
import React, { useState } from 'react';
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    backgroundColor: '#3b82f6',
    paddingTop: 40,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#93c5fd',
  },
  content: {
    padding: 20,
    gap: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 12,
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  memberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  memberEmail: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  inviteCard: {
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  inviteCode: {
    fontSize: 20,
    fontWeight: '700',
    color: '#3b82f6',
    fontFamily: 'monospace',
    textAlign: 'center',
    marginVertical: 8,
  },
  inviteLabel: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
  },
  copyButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  copyButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  formGroup: {
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
    backgroundColor: 'white',
  },
  button: {
    backgroundColor: '#10b981',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    paddingVertical: 20,
  },
  tabButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#d1d5db',
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  tabButtonTextActive: {
    color: 'white',
  },
});

export default function MembersScreen() {
  const { addMembership, saveUser, addInvite, state } = useApp();
  const group = useCurrentGroup();
  const members = useGroupMembers();
  const currentUser = state.currentUser;

  const [tab, setTab] = useState<'members' | 'invite'>('members');
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  const handleGenerateInvite = async () => {
    setLoading(true);
    try {
      const code = generateInviteCode();
      const now = new Date().toISOString();

      const newInvite: Invite = {
        id: generateId(),
        group_id: group!.id,
        code,
        created_by: currentUser!.id,
        created_at: now,
      };

      await addInvite(newInvite);
      setInviteCode(code);
      Alert.alert('Success', 'Invite code generated! Share it with your friend.');
    } catch (error) {
      Alert.alert('Error', 'Failed to generate invite code.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGroup = async () => {
    if (!joinCode.trim()) {
      Alert.alert('Error', 'Please enter an invite code');
      return;
    }

    setLoading(true);
    try {
      const storageService = require('@/src/services/storage').storageService;
      const invite = await storageService.getInviteByCode(joinCode.toUpperCase());

      if (!invite) {
        Alert.alert('Code Invalid', 'Please try again', [
          {
            text: 'OK',
            onPress: () => {
              setJoinCode('');
            },
          },
        ]);
        setLoading(false);
        return;
      }

      // Check if user already in group
      const existingMembership = Object.values(state.memberships).find(
        m => m.user_id === currentUser!.id && m.group_id === invite.group_id
      );

      if (existingMembership) {
        Alert.alert('Info', 'You are already a member of this group');
        setLoading(false);
        return;
      }

      // Add membership
      const membership = {
        id: generateId(),
        user_id: currentUser!.id,
        group_id: invite.group_id,
        role: 'member' as const,
        joined_at: new Date().toISOString(),
      };

      await addMembership(membership);
      Alert.alert('Success', 'Joined the group!');
      setJoinCode('');
    } catch (error) {
      Alert.alert('Error', 'Failed to join group. Please try again.');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (!group || !currentUser) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>No group selected</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Members</Text>
        <Text style={styles.headerSubtitle}>{members.length} member{members.length !== 1 ? 's' : ''}</Text>
      </View>

      <ScrollView style={{ padding: 20 }} scrollEnabled={false}>
        {/* Tab Buttons */}
        <View style={styles.tabButtons}>
          <TouchableOpacity
            style={[styles.tabButton, tab === 'members' && styles.tabButtonActive]}
            onPress={() => setTab('members')}
          >
            <Text style={[styles.tabButtonText, tab === 'members' && styles.tabButtonTextActive]}>
              Members
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, tab === 'invite' && styles.tabButtonActive]}
            onPress={() => setTab('invite')}
          >
            <Text style={[styles.tabButtonText, tab === 'invite' && styles.tabButtonTextActive]}>
              Invite
            </Text>
          </TouchableOpacity>
        </View>

        {/* Members Tab */}
        {tab === 'members' && (
          <>
            <Text style={styles.sectionTitle}>Group Members</Text>
            {members.length > 0 ? (
              <View style={styles.card}>
                {members.map((member, index) => (
                  <View key={member.id}>
                    <View style={styles.memberItem}>
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>{member.name}</Text>
                        <Text style={styles.memberEmail}>{member.email}</Text>
                      </View>
                    </View>
                    {index < members.length - 1 && <View style={{ height: 0 }} />}
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>No members yet</Text>
            )}
          </>
        )}

        {/* Invite Tab */}
        {tab === 'invite' && (
          <>
            <Text style={styles.sectionTitle}>Invite Members</Text>
            
            {!inviteCode ? (
              <>
                <Text style={styles.label}>Generate an invite code to share with friends</Text>
                <TouchableOpacity
                  style={styles.button}
                  onPress={handleGenerateInvite}
                  disabled={loading}
                >
                  <Text style={styles.buttonText}>{loading ? 'Generating...' : 'Generate Invite Code'}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.inviteCard}>
                <Text style={styles.inviteLabel}>Share this code</Text>
                <Text style={styles.inviteCode}>{inviteCode}</Text>
                <Text style={styles.inviteLabel}>Your friend can enter this code to join the group</Text>
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={() => {
                    Alert.alert('Copied', 'Invite code copied to clipboard');
                  }}
                >
                  <Text style={styles.copyButtonText}>Copy Code</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Join Group Section */}
            <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Join a Group</Text>
            <Text style={styles.label}>Enter an invite code from a friend</Text>
            <View style={styles.formGroup}>
              <TextInput
                style={styles.input}
                placeholder="Enter 6-character code"
                value={joinCode}
                onChangeText={text => setJoinCode(text.toUpperCase())}
                editable={!loading}
                maxLength={6}
              />
              <TouchableOpacity
                style={styles.button}
                onPress={handleJoinGroup}
                disabled={loading || !joinCode.trim()}
              >
                <Text style={styles.buttonText}>{loading ? 'Joining...' : 'Join Group'}</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ScrollView>
    </ScrollView>
  );
}
