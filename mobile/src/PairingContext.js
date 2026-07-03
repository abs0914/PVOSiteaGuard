// Holds the in-progress pairing session as the technician moves through
// the wizard: token → site → checklist → camera details → test → register.
import { createContext, useContext, useState } from 'react';

const PairingContext = createContext(null);

const INITIAL = {
  token: null,
  site: null,
  checklist: {}, // itemKey -> boolean
  camera: {
    camera_name: '',
    location_note: '',
    camera_model: '',
    chipset: '',
    firmware_version: '',
    rtsp_url: '',
    onvif_host: '',
    onvif_port: '',
    onvif_username: '',
    onvif_password: '',
    ptz_supported: false,
    audio_supported: false,
    notes: '',
  },
  rtspTest: null,
  onvifTest: null,
  registeredCameraId: null,
};

export function PairingProvider({ children }) {
  const [session, setSession] = useState(INITIAL);

  const update = (patch) => setSession((s) => ({ ...s, ...patch }));
  const updateCamera = (patch) =>
    setSession((s) => ({ ...s, camera: { ...s.camera, ...patch } }));
  const reset = () => setSession(INITIAL);

  return (
    <PairingContext.Provider value={{ session, update, updateCamera, reset }}>
      {children}
    </PairingContext.Provider>
  );
}

export function usePairing() {
  return useContext(PairingContext);
}
