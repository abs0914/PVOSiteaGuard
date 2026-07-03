import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { api, setToken } from '../api';
import { s, colors } from '../theme';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function login() {
    setError('');
    setBusy(true);
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
      if (!['technician', 'admin'].includes(data.user.role)) {
        throw new Error('This app is for technician accounts only');
      }
      await setToken(data.token);
      navigation.replace('ScanQR');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.container, { justifyContent: 'center' }]}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <View style={{
            width: 64, height: 64, borderRadius: 16, backgroundColor: colors.brand,
            alignItems: 'center', justifyContent: 'center', marginBottom: 14,
          }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 22 }}>SG</Text>
          </View>
          <Text style={s.title}>PVO SiteGuard</Text>
          <Text style={s.subtitle}>Technician Pairing App</Text>
        </View>

        <View style={s.card}>
          <Text style={s.label}>Email</Text>
          <TextInput
            style={s.input}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@company.com"
            placeholderTextColor={colors.textDim}
            value={email}
            onChangeText={setEmail}
          />
          <Text style={s.label}>Password</Text>
          <TextInput
            style={s.input}
            secureTextEntry
            placeholder="••••••••"
            placeholderTextColor={colors.textDim}
            value={password}
            onChangeText={setPassword}
          />
          {error ? <Text style={s.error}>{error}</Text> : null}
          <TouchableOpacity style={s.btn} onPress={login} disabled={busy}>
            <Text style={s.btnText}>{busy ? 'Signing in…' : 'Sign in'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ color: colors.textDim, fontSize: 11, textAlign: 'center' }}>
          Authorized personnel only. All activity is logged.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
