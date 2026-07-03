// Camera preparation checklist. The first two items (ownership +
// authorization) are mandatory attestations enforced again server-side
// at registration time.
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

export const CHECKLIST_ITEMS = [
  {
    key: 'owned',
    required: true,
    text: 'Camera is owned by the client or PhilVirtualOffice, with written authorization on file',
  },
  {
    key: 'authorized',
    required: true,
    text: 'Written authorization covers RTSP activation / firmware changes for this device',
  },
  { key: 'reset', text: 'Camera is reset and physically accessible' },
  { key: 'app_access', text: 'V380 app access to this camera is available' },
  { key: 'official_rtsp', text: 'Checked whether RTSP/ONVIF can be enabled officially (app settings / vendor docs)' },
  { key: 'chipset_check', text: 'If open firmware is needed: chipset compatibility confirmed BEFORE flashing (e.g. OpenIPC supported list)' },
  { key: 'vlc_test', text: 'RTSP stream verified working in VLC or FFmpeg locally' },
  { key: 'vps_reachable', text: 'Stream reachable from the VPS (or via network tunnel)' },
];

export default function ChecklistScreen({ navigation }) {
  const { session, update } = usePairing();
  const checklist = session.checklist;

  const toggle = (key) => update({ checklist: { ...checklist, [key]: !checklist[key] } });
  const requiredDone = CHECKLIST_ITEMS.filter((i) => i.required).every((i) => checklist[i.key]);

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>Camera Preparation</Text>
      <Text style={s.subtitle}>{session.site?.site_name}</Text>

      <View style={s.warnBox}>
        <Text style={s.warnText}>
          ⚠ Only prepare cameras that are owned and authorized. Never bypass another owner's
          credentials or cloud account. Always try official RTSP/ONVIF activation before
          considering open firmware. Flashing firmware may permanently brick the camera and
          voids its warranty.
        </Text>
      </View>

      {CHECKLIST_ITEMS.map((item) => {
        const checked = Boolean(checklist[item.key]);
        return (
          <TouchableOpacity
            key={item.key}
            style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }]}
            onPress={() => toggle(item.key)}
          >
            <View style={{
              width: 24, height: 24, borderRadius: 6, borderWidth: 2,
              borderColor: checked ? colors.green : colors.inputBorder,
              backgroundColor: checked ? colors.green : 'transparent',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {checked && <Text style={{ color: '#052e16', fontWeight: '800' }}>✓</Text>}
            </View>
            <Text style={{ color: colors.text, fontSize: 14, flex: 1, lineHeight: 20 }}>
              {item.text}
              {item.required && <Text style={{ color: colors.amber }}> *</Text>}
            </Text>
          </TouchableOpacity>
        );
      })}

      {!requiredDone && (
        <Text style={{ color: colors.amber, fontSize: 12, marginTop: 4 }}>
          * Ownership and authorization must be confirmed to continue.
        </Text>
      )}

      <TouchableOpacity
        style={[s.btn, !requiredDone && { opacity: 0.4 }]}
        disabled={!requiredDone}
        onPress={() => navigation.navigate('CameraModel')}
      >
        <Text style={s.btnText}>Continue →</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
