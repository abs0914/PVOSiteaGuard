# PVO SiteGuard

Self-hosted cloud CCTV monitoring platform for **PhilVirtualOffice**.

V380-class IP cameras are prepared by authorized technicians to expose
RTSP/ONVIF streams, registered through a mobile pairing app, proxied by
MediaMTX, and viewed in the browser over low-latency **WebRTC** with an
**HLS** fallback — with role-based access, encrypted credentials, and a
full audit trail.

```
┌─────────┐  RTSP   ┌──────────┐  WHEP/HLS   ┌───────┐   HTTPS   ┌─────────┐
│ Cameras ├────────►│ MediaMTX ├────────────►│ Nginx ├──────────►│ Browser │
└─────────┘         └────┬─────┘             └───┬───┘           └─────────┘
                         │ control API + auth    │ /api
                    ┌────┴─────────┐             │
                    │  Backend     │◄────────────┘
                    │  Express +   │◄─────────── Mobile pairing app
                    │  SQLite      │             (Expo / React Native)
                    └──────────────┘
```

## Repository layout

| Path        | Contents |
|-------------|----------|
| `backend/`  | Node.js + Express API, SQLite (better-sqlite3), JWT auth, MediaMTX integration, ONVIF PTZ, audit logs |
| `frontend/` | React + Vite + Tailwind dashboard (dark security-ops UI) |
| `mobile/`   | Expo / React Native technician pairing app |
| `deploy/`   | MediaMTX config, Nginx config, systemd unit, PM2 ecosystem, deployment guide |
| `docs/`     | Technician camera preparation guide, admin manual, client manual |

## Quick start (development)

```bash
# Backend (http://localhost:4000)
cd backend
npm install
npm run db:init && npm run db:seed   # admin: admin@philvirtualoffice.com / ChangeMeNow!123
npm run dev

# Frontend (http://localhost:5173, proxies /api to :4000)
cd frontend
npm install
npm run dev

# Mobile app
cd mobile
npm install
npx expo start   # set extra.apiBaseUrl in app.json to your backend URL
```

For a real deployment (Ubuntu VPS + Nginx + PM2 + MediaMTX + Let's Encrypt),
follow **[deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md)**.

## Key features

- **Roles**: admin, monitor, client, technician — enforced server-side on
  every route; per-camera grants (view / audio / PTZ) in `user_camera_access`.
- **Streaming**: cameras are dynamic MediaMTX paths (`cam_<id>`), pulled
  on demand. Browsers get short-lived tokenized WHEP/HLS URLs; MediaMTX
  validates every playback request against the backend. Raw RTSP URLs and
  ONVIF credentials are AES-256-GCM encrypted at rest and never sent to
  any client.
- **Pairing**: admins mint single-use, expiring QR tokens; technicians scan
  them in the mobile app, walk a safety checklist, test RTSP/ONVIF from the
  server, and register the camera.
- **PTZ**: ONVIF ContinuousMove/Stop/GotoHome via the backend, gated by
  `can_control_ptz` and rate-limited.
- **Health**: periodic MediaMTX polling records online/offline transitions
  into event logs; `ffprobe` powers on-demand stream tests.
- **Audit**: logins, camera views, PTZ commands, registrations, and user
  changes are written to `audit_logs`.

## Security policy for camera preparation

PVO SiteGuard supports camera modification, RTSP activation, or firmware
replacement **only** on cameras owned by the client or PhilVirtualOffice,
with **written authorization**. The platform and its documentation contain
no exploit code, credential bypasses, or unauthorized-access methods, and
technicians must never bypass another owner's credentials or cloud account.
See [docs/TECHNICIAN_GUIDE.md](docs/TECHNICIAN_GUIDE.md).

## Roadmap

- **Phase 1 (this MVP)**: login/roles, sites, camera registration, MediaMTX
  playback, camera grid, mobile pairing app.
- **Phase 2 (included)**: PTZ, event logs, stream health monitoring, HLS
  fallback, audit logs.
- **Phase 3 (planned)**: recording, motion alerts, multi-site monitoring
  dashboard, subscription billing readiness.
