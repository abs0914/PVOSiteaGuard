import { View, Text, TouchableOpacity } from 'react-native';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export default function SuccessScreen({ navigation }) {
  const { session, reset } = usePairing();

  function pairAnother() {
    reset();
    navigation.reset({ index: 0, routes: [{ name: 'ScanQR' }] });
  }

  return (
    <View style={[s.screen, { justifyContent: 'center', padding: 24 }]}>
      <View style={{ alignItems: 'center' }}>
        <View style={{
          width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(34,197,94,0.15)',
          borderWidth: 2, borderColor: colors.green,
          alignItems: 'center', justifyContent: 'center', marginBottom: 20,
        }}>
          <Text style={{ color: colors.green, fontSize: 36 }}>✓</Text>
        </View>
        <Text style={s.title}>Camera Registered</Text>
        <Text style={[s.subtitle, { textAlign: 'center' }]}>
          "{session.camera.camera_name}" is now registered to {session.site?.site_name}
          {session.registeredCameraId ? ` (ID #${session.registeredCameraId})` : ''}.
          {'\n'}It will appear in the monitoring dashboard shortly.
        </Text>
      </View>

      <TouchableOpacity style={s.btn} onPress={pairAnother}>
        <Text style={s.btnText}>Pair another camera</Text>
      </TouchableOpacity>
    </View>
  );
}
