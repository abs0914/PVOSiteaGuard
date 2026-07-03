# PVO SiteGuard — Ubuntu VPS Deployment Guide

Target: Ubuntu 22.04/24.04 LTS VPS with a public IP and a DNS record
(`siteguard.philvirtualoffice.com`) pointing at it.

Components:

| Component  | Runs as              | Port (bind)        | Public? |
|------------|----------------------|--------------------|---------|
| Backend    | PM2 (`siteguard-api`)| 4000 (localhost)   | via Nginx `/api/` |
| MediaMTX   | systemd              | 8554/8888/8889/9997 (localhost), UDP 8189 | WHEP/HLS via Nginx, UDP 8189 direct |
| Frontend   | static files         | —                  | via Nginx `/` |
| Nginx      | systemd              | 80/443             | yes |

---

## 1. Install Node.js (LTS)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs build-essential
node --version   # v22.x
```

## 2. Install Nginx

```bash
sudo apt-get install -y nginx
```

## 3. Install MediaMTX

```bash
sudo useradd -r -s /usr/sbin/nologin mediamtx
sudo mkdir -p /opt/mediamtx
# Get the latest linux_amd64 release from https://github.com/bluenviron/mediamtx/releases
curl -L -o /tmp/mediamtx.tar.gz \
  https://github.com/bluenviron/mediamtx/releases/latest/download/mediamtx_linux_amd64.tar.gz
sudo tar -xzf /tmp/mediamtx.tar.gz -C /opt/mediamtx
sudo cp deploy/mediamtx.yml /opt/mediamtx/mediamtx.yml
sudo chown -R mediamtx:mediamtx /opt/mediamtx
```

Edit `/opt/mediamtx/mediamtx.yml` and set `webrtcAdditionalHosts` to your
VPS **public IP** (required for WebRTC through NAT).

## 4. Install FFmpeg

```bash
sudo apt-get install -y ffmpeg
ffprobe -version
```

## 5. Deploy and configure the backend

```bash
sudo mkdir -p /opt/siteguard /var/log/siteguard
sudo git clone https://github.com/abs0914/PVOSiteaGuard.git /opt/siteguard
cd /opt/siteguard/backend
npm ci --omit=dev

cp .env.example .env
# Generate secrets:
openssl rand -hex 64   # → JWT_SECRET
openssl rand -hex 32   # → ENCRYPTION_KEY
openssl rand -hex 32   # → MEDIAMTX_AUTH_SHARED_SECRET
nano .env              # set PUBLIC_BASE_URL=https://siteguard.philvirtualoffice.com,
                       # CORS_ORIGINS, SEED_ADMIN_* etc.

npm run db:init
npm run db:seed        # creates the initial admin account
```

## 6. Build the React frontend

```bash
cd /opt/siteguard/frontend
npm ci
npm run build
sudo mkdir -p /var/www/siteguard
sudo cp -r dist/* /var/www/siteguard/
```

## 7. Run the backend with PM2

```bash
sudo npm install -g pm2
cd /opt/siteguard
pm2 start deploy/ecosystem.config.js
pm2 save
pm2 startup            # follow the printed instructions
curl http://127.0.0.1:4000/api/health   # {"ok":true,...}
```

## 8. Run MediaMTX as a systemd service

```bash
sudo cp deploy/mediamtx.service /etc/systemd/system/mediamtx.service
sudo systemctl daemon-reload
sudo systemctl enable --now mediamtx
systemctl status mediamtx
```

## 9. Configure the Nginx reverse proxy

```bash
sudo cp deploy/nginx-siteguard.conf /etc/nginx/sites-available/siteguard
# Edit server_name if your domain differs
sudo ln -s /etc/nginx/sites-available/siteguard /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Firewall (ufw):

```bash
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 8189/udp    # WebRTC media
sudo ufw enable
```

## 10. Add SSL with Certbot (Let's Encrypt)

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d siteguard.philvirtualoffice.com
sudo certbot renew --dry-run
```

After this, all traffic is HTTPS. The backend also sets
`PUBLIC_BASE_URL=https://...` so all playback URLs are HTTPS.

## 11. Test WebRTC and HLS playback

1. Log in at `https://siteguard.philvirtualoffice.com` as the seeded admin.
2. Create a site (Sites Management) and register a camera with a reachable
   RTSP URL (Camera Management → Add camera), or pair one via the mobile app.
3. Click **Test** on the camera row — this runs `ffprobe` from the VPS and
   must report the stream resolution/codec.
4. Open the Camera Grid. The player connects via WebRTC (a `WEBRTC` badge
   shows top-right of the video). If WebRTC cannot connect (e.g. UDP 8189
   blocked for the viewer), it automatically falls back to HLS.
5. To force-test HLS, temporarily block UDP 8189 client-side or open the
   `hls_url` returned by `GET /api/cameras/:id/stream` in Safari.

Troubleshooting:
- `journalctl -u mediamtx -f` — MediaMTX logs (path add, source connect, auth callbacks)
- `pm2 logs siteguard-api` — backend logs
- WebRTC connects but no video → check `webrtcAdditionalHosts` is the public IP
  and UDP 8189 is open.

## 12. Test the mobile pairing app

1. In `mobile/app.json`, set `extra.apiBaseUrl` to your HTTPS domain.
2. `cd mobile && npm install && npx expo start` — run on a device with Expo Go
   (or build with EAS for distribution).
3. Log in with a **technician** account (create one in User Management).
4. In the web dashboard: Sites Management → **Pairing QR** on a site.
5. Scan the QR in the app, walk the checklist, test the RTSP URL, register.
6. The camera appears in Camera Management; the pairing token shows as
   `used` in the Technician Setup dashboard.

---

## Updating

```bash
cd /opt/siteguard && sudo git pull
cd backend && npm ci --omit=dev && pm2 restart siteguard-api
cd ../frontend && npm ci && npm run build && sudo cp -r dist/* /var/www/siteguard/
```

## Backups

The entire application state is in the SQLite file:

```bash
sqlite3 /opt/siteguard/backend/data/siteguard.db ".backup /backup/siteguard-$(date +%F).db"
```

Back up `/opt/siteguard/backend/.env` separately and securely — the
`ENCRYPTION_KEY` in it is required to decrypt stored camera credentials.
