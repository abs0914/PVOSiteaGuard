// Final review + registration. Sends the whole pairing payload including
// the mandatory ownership/authorization attestations from the checklist.
import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { api } from '../api';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

function Row({ label, value }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
      <Text style={{ color: colors.textDim, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, flexShrink: 1, textAlign: 'right' }}>
        {value || '—'}
      </Text>
    </View>
  );
}

export default function SubmitScreen({ navigation }) {
  const { session, update } = usePairing();
  const cam = session.camera;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function register() {
    setBusy(true);
    setError('');
    try {
      const notes = [
        cam.location_note && `Location: ${cam.location_note}`,
        cam.notes,
      ].filter(Boolean).join(' | ');

      const data = await api('/api/pairing/register-camera', {
        method: 'POST',
        body: {
          token: session.token,
          camera_name: cam.camera_name,
          camera_model: cam.camera_model,
          chipset: cam.chipset,
          firmware_version: cam.firmware_version,
          rtsp_url: cam.rtsp_url,
          onvif_host: cam.onvif_host || null,
          onvif_port: cam.onvif_port ? Number(cam.onvif_port) : null,
          onvif_username: cam.onvif_username || null,
          onvif_password: cam.onvif_password || null,
          ptz_supported: cam.ptz_supported,
          audio_supported: cam.audio_supported,
          notes,
          ownership_confirmed: Boolean(session.checklist.owned),
          authorization_confirmed: Boolean(session.checklist.authorized),
        },
      });
      update({ registeredCameraId: data.camera_id });
      navigation.replace('Success');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>Submit Registration</Text>
      <Text style={s.subtitle}>Review before registering to {session.site?.site_name}.</Text>

      <View style={s.card}>
        <Row label="Camera name" value={cam.camera_name} />
        <Row label="Location" value={cam.location_note} />
        <Row label="Model" value={cam.camera_model} />
        <Row label="Chipset" value={cam.chipset} />
        <Row label="Firmware" value={cam.firmware_version} />
        <Row label="RTSP verified" value={session.rtspTest?.ok ? '✓ yes' : 'no'} />
        <Row label="ONVIF" value={cam.onvif_host ? `${cam.onvif_host}:${cam.onvif_port || 80}` : 'not configured'} />
        <Row label="PTZ" value={cam.ptz_supported ? 'yes' : 'no'} />
        <Row label="Audio" value={cam.audio_supported ? 'yes' : 'no'} />
        <Row label="Ownership confirmed" value={session.checklist.owned ? '✓ yes' : 'NO'} />
        <Row label="Authorization confirmed" value={session.checklist.authorized ? '✓ yes' : 'NO'} />
      </View>

      <View style={s.warnBox}>
        <Text style={s.warnText}>
          By registering, you confirm this camera is production-ready: authorized, tested, and
          streaming. The RTSP credentials will be stored encrypted and never shown to viewers.
        </Text>
      </View>

      {error ? <Text style={s.error}>{error}</Text> : null}

      <TouchableOpacity style={s.btn} disabled={busy} onPress={register}>
        <Text style={s.btnText}>{busy ? 'Registering…' : 'Register camera'}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.btnSecondary} onPress={() => navigation.goBack()}>
        <Text style={s.btnTextSecondary}>← Back</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
