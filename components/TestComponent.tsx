import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  card: {
    backgroundColor: 'white',
    padding: 24,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 16,
    color: '#4b5563',
    marginBottom: 24,
  },
  buttonContainer: {
    marginTop: 24,
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 4,
  },
  buttonGreen: {
    backgroundColor: '#10b981',
  },
  buttonBlue: {
    backgroundColor: '#3b82f6',
  },
  buttonText: {
    color: 'white',
    fontWeight: '600',
  },
});

export default function TestComponent() {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Inline Styles Test</Text>
        <Text style={styles.subtitle}>If you see this styled text, the app is working!</Text>
      </View>

      <View style={styles.buttonContainer}>
        <View style={[styles.button, styles.buttonGreen]}>
          <Text style={styles.buttonText}>Button 1</Text>
        </View>
        <View style={[styles.button, styles.buttonBlue]}>
          <Text style={styles.buttonText}>Button 2</Text>
        </View>
      </View>
    </View>
  );
}
