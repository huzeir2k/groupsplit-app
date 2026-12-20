import { useApp } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/**
 * Holds back every screen until saved data is ready. A failed load stops here:
 * carrying on would look like a fresh install and invite overwriting real data.
 */
export default function LoadGate({ children }: { children: React.ReactNode }) {
  const { state, loadAllData } = useApp();

  if (state.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (state.error) {
    return (
      <View style={styles.center}>
        <Text style={common.modalTitle}>Couldn&apos;t load your data</Text>
        <Text style={[common.headerSubtitle, styles.message]}>
          Nothing has been deleted or changed.
        </Text>
        <TouchableOpacity style={[common.button, styles.button]} onPress={loadAllData}>
          <Text style={common.buttonText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: colors.background,
  },
  message: {
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    paddingHorizontal: 24,
  },
});
