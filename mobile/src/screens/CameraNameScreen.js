import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export default function CameraNameScreen({ navigation }) {
  const { session, updateCamera } = usePairing();
  const cam = session.camera;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>Camera Name & Location</Text>
      <Text style={s.subtitle}>How this camera will appear in the monitoring dashboard.</Text>

      <View style={s.card}>
        <Text style={[s.label, { marginTop: 0 }]}>Camera name *</Text>
        <TextInput style={s.input} placeholder="e.g. Front Gate" placeholderTextColor={colors.textDim}
          value={cam.camera_name} onChangeText={(v) => updateCamera({ camera_name: v })} />

        <Text style={s.label}>Location within site</Text>
        <TextInput style={s.input} placeholder="e.g. Main entrance, facing street"
          placeholderTextColor={colors.textDim}
          value={cam.location_note} onChangeText={(v) => updateCamera({ location_note: v })} />
      </View>

      <TouchableOpacity
        style={[s.btn, !cam.camera_name.trim() && { opacity: 0.4 }]}
        disabled={!cam.camera_name.trim()}
        onPress={() => navigation.navigate('Submit')}
      >
        <Text style={s.btnText}>Review & register →</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
