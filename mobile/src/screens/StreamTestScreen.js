// RTSP / ONVIF validation. Tests run FROM THE SERVER (backend probes with
// ffprobe / ONVIF SOAP), which also proves the VPS can reach the stream.
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { api } from '../api';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export default function StreamTestScreen({ navigation }) {
  const { session, update, updateCamera } = usePairing();
  const cam = session.camera;
  const [busy, setBusy] = useState('');
  const [rtspResult, setRtspResult] = useState(session.rtspTest);
  const [onvifResult, setOnvifResult] = useState(session.onvifTest);

  async function testRtsp() {
    setBusy('rtsp');
    setRtspResult(null);
    try {
      const r = await api('/api/pairing/test-rtsp', {
        method: 'POST',
        body: { rtsp_url: cam.rtsp_url },
      });
      setRtspResult(r);
      update({ rtspTest: r });
      if (r.audio) updateCamera({ audio_supported: true });
    } catch (err) {
      const r = { ok: false, error: err.message };
      setRtspResult(r);
      update({ rtspTest: r });
    } finally {
      setBusy('');
    }
  }

  async function testOnvif() {
    setBusy('onvif');
    setOnvifResult(null);
    try {
      const r = await api('/api/pairing/test-onvif', {
        method: 'POST',
        body: {
          host: cam.onvif_host,
          port: cam.onvif_port ? Number(cam.onvif_port) : 80,
          username: cam.onvif_username,
          password: cam.onvif_password,
        },
      });
      setOnvifResult(r);
      update({ onvifTest: r });
      if (r.ok && r.firmware_version && !cam.firmware_version) {
        updateCamera({ firmware_version: r.firmware_version });
      }
    } catch (err) {
      const r = { ok: false, error: err.message };
      setOnvifResult(r);
      update({ onvifTest: r });
    } finally {
      setBusy('');
    }
  }

  const rtspOk = rtspResult?.ok;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>RTSP / ONVIF Test</Text>
      <Text style={s.subtitle}>
        Tests run from the SiteGuard server — a pass here means the VPS can pull the stream.
      </Text>

      <View style={s.card}>
        <Text style={[s.label, { marginTop: 0 }]}>RTSP URL *</Text>
        <TextInput style={[s.input, { fontSize: 13 }]} autoCapitalize="none"
          placeholder="rtsp://user:pass@192.168.1.10:554/live/ch00_0"
          placeholderTextColor={colors.textDim}
          value={cam.rtsp_url} onChangeText={(v) => updateCamera({ rtsp_url: v })} />
        <TouchableOpacity style={s.btn} disabled={!cam.rtsp_url || busy === 'rtsp'} onPress={testRtsp}>
          <Text style={s.btnText}>{busy === 'rtsp' ? 'Probing stream…' : 'Test RTSP stream'}</Text>
        </TouchableOpacity>
        {rtspResult && (
          <Text style={rtspResult.ok ? s.ok : s.error}>
            {rtspResult.ok
              ? `✓ Stream OK — ${rtspResult.video.width}×${rtspResult.video.height} ${rtspResult.video.codec}${rtspResult.audio ? ' + audio' : ''}`
              : `✗ ${rtspResult.error}`}
          </Text>
        )}
      </View>

      <View style={s.card}>
        <Text style={[s.label, { marginTop: 0 }]}>ONVIF (optional — needed for PTZ)</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput style={[s.input, { flex: 2 }]} autoCapitalize="none" placeholder="Host / IP"
            placeholderTextColor={colors.textDim}
            value={cam.onvif_host} onChangeText={(v) => updateCamera({ onvif_host: v })} />
          <TextInput style={[s.input, { flex: 1 }]} keyboardType="numeric" placeholder="80"
            placeholderTextColor={colors.textDim}
            value={String(cam.onvif_port || '')} onChangeText={(v) => updateCamera({ onvif_port: v })} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TextInput style={[s.input, { flex: 1 }]} autoCapitalize="none" placeholder="Username"
            placeholderTextColor={colors.textDim}
            value={cam.onvif_username} onChangeText={(v) => updateCamera({ onvif_username: v })} />
          <TextInput style={[s.input, { flex: 1 }]} secureTextEntry placeholder="Password"
            placeholderTextColor={colors.textDim}
            value={cam.onvif_password} onChangeText={(v) => updateCamera({ onvif_password: v })} />
        </View>
        <TouchableOpacity style={s.btnSecondary} disabled={!cam.onvif_host || busy === 'onvif'} onPress={testOnvif}>
          <Text style={s.btnTextSecondary}>{busy === 'onvif' ? 'Connecting…' : 'Test ONVIF'}</Text>
        </TouchableOpacity>
        {onvifResult && (
          <Text style={onvifResult.ok ? s.ok : s.error}>
            {onvifResult.ok
              ? `✓ ${onvifResult.manufacturer || 'Device'} ${onvifResult.model || ''} — fw ${onvifResult.firmware_version || '?'}`
              : `✗ ${onvifResult.error}`}
          </Text>
        )}
      </View>

      <TouchableOpacity
        style={[s.btn, !rtspOk && { opacity: 0.4 }]}
        disabled={!rtspOk}
        onPress={() => navigation.navigate('CameraName')}
      >
        <Text style={s.btnText}>Stream verified — continue →</Text>
      </TouchableOpacity>
      {!rtspOk && (
        <Text style={{ color: colors.textDim, fontSize: 12, marginTop: 8, textAlign: 'center' }}>
          A successful RTSP test is required before registration.
        </Text>
      )}
    </ScrollView>
  );
}
