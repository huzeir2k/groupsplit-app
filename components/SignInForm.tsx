import { useSync } from '@/src/hooks';
import { colors, common } from '@/src/theme';
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';

/** Sign in with a code sent by email. New addresses get an account automatically. */
export default function SignInForm({ initialEmail = '' }: { initialEmail?: string }) {
  const { sendCode, confirmCode } = useSync();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const address = email.trim().toLowerCase();
  const canSubmit = !loading && (codeSent ? code.trim().length >= 6 : /^\S+@\S+\.\S+$/.test(address));

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setLoading(true);
    const problem = codeSent ? await confirmCode(address, code.trim()) : await sendCode(address);
    setLoading(false);
    setError(problem);
    if (!problem && !codeSent) setCodeSent(true);
  };

  return (
    <View style={{ gap: 16 }}>
      <View>
        <Text style={common.label}>{codeSent ? `Code sent to ${address}` : 'Email'}</Text>
        {codeSent ? (
          <TextInput
            key="code"
            style={common.input}
            placeholder="6-digit code"
            placeholderTextColor={colors.textFaint}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={handleSubmit}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            editable={!loading}
          />
        ) : (
          <TextInput
            key="email"
            style={common.input}
            placeholder="you@example.com"
            placeholderTextColor={colors.textFaint}
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={handleSubmit}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            editable={!loading}
          />
        )}
        {error ? <Text style={common.fieldError}>{error}</Text> : null}
      </View>
      <TouchableOpacity
        style={[common.button, !canSubmit && common.buttonDisabled]}
        onPress={handleSubmit}
        disabled={!canSubmit}
      >
        <Text style={common.buttonText}>
          {loading ? 'Please wait...' : codeSent ? 'Sign In' : 'Email me a code'}
        </Text>
      </TouchableOpacity>
      {codeSent && (
        <TouchableOpacity
          onPress={() => {
            setCodeSent(false);
            setCode('');
            setError(null);
          }}
          disabled={loading}
        >
          <Text style={common.link}>Use a different email or send a new code</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
