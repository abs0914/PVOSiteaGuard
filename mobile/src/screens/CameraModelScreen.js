// Records the exact hardware identity: model, chipset, firmware. This is
// what determines whether official RTSP or open firmware is even possible.
import { View, Text, TextInput, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export default function CameraModelScreen({ navigation }) {
  const { session, updateCamera } = usePairing();
  const cam = session.camera;

  const canContinue = cam.camera_model.trim().length > 0;

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>Camera Model & Chipset</Text>
      <Text style={s.subtitle}>
        Identify the exact hardware before choosing an activation method.
      </Text>

      <View style={s.card}>
        <Text style={[s.label, { marginTop: 0 }]}>Camera model *</Text>
        <TextInput style={s.input} placeholder="e.g. V380 Pro Q6" placeholderTextColor={colors.textDim}
          value={cam.camera_model} onChangeText={(v) => updateCamera({ camera_model: v })} />

        <Text style={s.label}>Chipset</Text>
        <TextInput style={s.input} placeholder="e.g. Ingenic T31, Hi3518, BL-M7601" placeholderTextColor={colors.textDim}
          value={cam.chipset} onChangeText={(v) => updateCamera({ chipset: v })} />

        <Text style={s.label}>Firmware version</Text>
        <TextInput style={s.input} placeholder="From the V380 app device info" placeholderTextColor={colors.textDim}
          value={cam.firmware_version} onChangeText={(v) => updateCamera({ firmware_version: v })} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
          <Text style={{ color: colors.text, fontSize: 14 }}>PTZ supported</Text>
          <Switch value={cam.ptz_supported} onValueChange={(v) => updateCamera({ ptz_supported: v })}
            trackColor={{ true: colors.brand }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
          <Text style={{ color: colors.text, fontSize: 14 }}>Audio supported</Text>
          <Switch value={cam.audio_supported} onValueChange={(v) => updateCamera({ audio_supported: v })}
            trackColor={{ true: colors.brand }} />
        </View>

        <Text style={s.label}>Technician notes</Text>
        <TextInput style={[s.input, { height: 80, textAlignVertical: 'top' }]} multiline
          placeholder="Activation method used, wiring, mounting, etc."
          placeholderTextColor={colors.textDim}
          value={cam.notes} onChangeText={(v) => updateCamera({ notes: v })} />
      </View>

      <TouchableOpacity
        style={[s.btn, !canContinue && { opacity: 0.4 }]}
        disabled={!canContinue}
        onPress={() => navigation.navigate('StreamTest')}
      >
        <Text style={s.btnText}>Continue to stream test →</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
