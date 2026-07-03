// Scans the pairing QR generated in the admin dashboard, validates the
// token with the backend, then advances to the site details.
import { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { api } from '../api';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export default function ScanQRScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const { update } = usePairing();
  const [scanning, setScanning] = useState(true);
  const [manualToken, setManualToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function validate(tokenValue) {
    setBusy(true);
    setError('');
    try {
      const data = await api('/api/pairing/validate-token', {
        method: 'POST',
        body: { token: tokenValue },
      });
      update({ token: tokenValue, site: data.site });
      navigation.navigate('SiteDetails');
    } catch (err) {
      setError(err.message);
      setScanning(true);
    } finally {
      setBusy(false);
    }
  }

  function onScanned({ data }) {
    if (!scanning || busy) return;
    setScanning(false);
    try {
      const payload = JSON.parse(data);
      if (payload.app !== 'pvo-siteguard' || !payload.token) {
        throw new Error('not a SiteGuard QR');
      }
      validate(payload.token);
    } catch {
      setError('Not a valid PVO SiteGuard pairing QR code');
      setTimeout(() => setScanning(true), 1500);
    }
  }

  return (
    <View style={s.screen}>
      <View style={s.container}>
        <Text style={s.title}>Scan Pairing QR</Text>
        <Text style={s.subtitle}>
          Ask the admin to generate a pairing QR from Sites Management.
        </Text>

        <View style={{
          height: 320, borderRadius: 16, overflow: 'hidden',
          borderWidth: 1, borderColor: colors.cardBorder, marginBottom: 16,
        }}>
          {permission?.granted ? (
            <CameraView
              style={{ flex: 1 }}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onScanned}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }}>
              <Text style={{ color: colors.textDim, marginBottom: 12, textAlign: 'center', paddingHorizontal: 20 }}>
                Camera permission is needed to scan the pairing QR code.
              </Text>
              <TouchableOpacity style={s.btn} onPress={requestPermission}>
                <Text style={s.btnText}>Grant camera access</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}
        {busy ? <Text style={s.ok}>Validating token…</Text> : null}

        <Text style={s.label}>Or enter token manually</Text>
        <TextInput
          style={s.input}
          autoCapitalize="none"
          placeholder="Pairing token"
          placeholderTextColor={colors.textDim}
          value={manualToken}
          onChangeText={setManualToken}
        />
        <TouchableOpacity
          style={s.btnSecondary}
          disabled={!manualToken || busy}
          onPress={() => validate(manualToken.trim())}
        >
          <Text style={s.btnTextSecondary}>Validate token</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
