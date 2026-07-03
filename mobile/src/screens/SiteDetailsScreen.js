import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { usePairing } from '../PairingContext';
import { s, colors } from '../theme';

function Row({ label, value }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[s.label, { marginTop: 0 }]}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 15 }}>{value || '—'}</Text>
    </View>
  );
}

export default function SiteDetailsScreen({ navigation }) {
  const { session } = usePairing();
  const site = session.site;

  if (!site) {
    navigation.replace('ScanQR');
    return null;
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.container}>
      <Text style={s.title}>Site Details</Text>
      <Text style={s.subtitle}>Confirm you are at the correct client site.</Text>

      <View style={s.card}>
        <Row label="Site name" value={site.site_name} />
        <Row label="Address" value={site.address} />
        <Row label="Contact person" value={site.contact_person} />
        <Row label="Contact number" value={site.contact_number} />
      </View>

      <TouchableOpacity style={s.btn} onPress={() => navigation.navigate('Checklist')}>
        <Text style={s.btnText}>This is the correct site →</Text>
      </TouchableOpacity>
      <TouchableOpacity style={s.btnSecondary} onPress={() => navigation.replace('ScanQR')}>
        <Text style={s.btnTextSecondary}>Scan a different QR</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
