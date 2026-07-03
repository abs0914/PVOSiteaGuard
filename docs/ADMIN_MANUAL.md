# PVO SiteGuard — Admin User Manual

As an **admin** you have full access: users, sites, cameras, stream
settings, pairing tokens, event logs, and the audit trail.

## First login

1. Sign in with the seeded admin account (from the server's `SEED_ADMIN_*`
   environment), then immediately change the password:
   **User Management → Edit** on your own account.
2. All logins, camera views, PTZ commands, and configuration changes are
   recorded in the audit trail (**Event Logs → Audit trail**).

## Managing users

**User Management** page:

- **Create** users with one of four roles:
  - **Admin** — full platform control.
  - **Monitor** — views assigned cameras, events; audio/PTZ if granted.
  - **Client** — views only their assigned cameras; audio/PTZ if granted.
  - **Technician** — uses the mobile pairing app; no camera viewing unless
    explicitly assigned.
- **Camera access** button (non-admin users): grant per-camera
  **View / Audio / PTZ** permissions. Unchecking *View* removes the
  assignment entirely. These grants are enforced server-side on every
  stream, audio, and PTZ request.
- Disable (status → disabled) rather than delete users you may need to
  re-enable; deleting removes their access grants.
- You cannot delete your own account or demote/disable the last active admin.

## Managing sites

**Sites Management** page:

- Create a site per client location: name, address, contact person/number,
  and optionally link a **client account** (that client then sees the site).
- **Pairing QR**: generates a single-use pairing token (default 60 min
  expiry) rendered as a QR code. Show it to the on-site technician — they
  scan it with the mobile app to register cameras into this site.
- Deleting a site deletes its cameras and their access grants.

## Managing cameras

**Camera Management** page:

- **Add camera** manually (site, name, model, chipset, RTSP URL, optional
  ONVIF host/port/credentials, capability flags) — or let technicians
  register via the pairing app.
- The RTSP URL and ONVIF credentials are stored **encrypted** and are never
  shown again in any client; leave those fields blank when editing to keep
  the current values.
- **Test** runs `ffprobe` from the server and reports resolution/codec;
  it also updates the camera's stream status.
- Each camera automatically gets a MediaMTX path (`cam_<id>`); the stream
  is pulled from the camera only while someone is watching.

## Monitoring

- **Dashboard** — camera/site counts, per-camera status, recent events.
- **Camera Grid** — live wall with lazy loading; at most 6 simultaneous
  streams are active to protect bandwidth. Click a tile for the full view.
- **Single camera view** — fullscreen, audio toggle (if supported and
  granted), PTZ pad (hold to move, release to stop), per-camera event feed.
- **Event Logs** — stream online/offline transitions, stream tests,
  registrations; the **Audit trail** tab shows who did what, from which IP.

## Pairing tokens

**Technician Setup** page lists recent tokens and their status
(active / used / expired / revoked). Tokens are single-use; generate a new
QR for each camera registration session.

## Security practices

- Enforce strong passwords (minimum 8 characters is required by the API;
  prefer longer).
- Review the audit trail periodically.
- Keep the VPS updated; renew TLS via certbot (automatic timer).
- Back up `backend/data/siteguard.db` and the backend `.env` (the
  `ENCRYPTION_KEY` is required to decrypt camera credentials).
