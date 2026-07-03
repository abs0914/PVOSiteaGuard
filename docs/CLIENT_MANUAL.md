# PVO SiteGuard — Client User Manual

Welcome to PVO SiteGuard, PhilVirtualOffice's CCTV monitoring platform.
As a **client**, you can watch the cameras assigned to your account from
any modern browser — no software installation needed.

## Signing in

1. Open the SiteGuard address provided by PhilVirtualOffice
   (e.g. `https://siteguard.philvirtualoffice.com`).
2. Sign in with the email and password given to you by your administrator.
3. Forgot your password? Contact your PhilVirtualOffice administrator —
   they can set a new one for you.

Your connection is always encrypted (HTTPS), and camera access is limited
to exactly the cameras assigned to your account.

## Watching your cameras

- **Dashboard** shows your camera list with live online/offline status.
- **Camera Grid** shows live thumbnails of your cameras. To save bandwidth,
  only the cameras visible on screen stream, and at most 6 stream at once.
- Click any camera to open the **full view**:
  - **Fullscreen** button (⛶) for a larger picture.
  - **Audio** toggle — available only if the camera has a microphone and
    audio access was granted to your account.
  - **PTZ pad** — if the camera is a pan/tilt model and PTZ control was
    granted to your account: press and hold an arrow to move, release to
    stop; `⌂` returns to the home position; `+`/`−` zoom.

## Video quality and connection states

The player automatically uses the lowest-latency connection available
(WebRTC) and falls back to standard streaming (HLS) if needed. You may see:

- **Connecting…** — the stream is starting (a camera that nobody was
  watching can take a few seconds to wake up).
- **Reconnecting…** — a brief network interruption; the player retries
  automatically.
- **Camera offline** — the camera or its internet connection is down.
  If it persists, contact PhilVirtualOffice support.

## Privacy and security

- Camera addresses and passwords are never exposed to your browser; you
  receive only secure, short-lived viewing links tied to your login.
- Every sign-in and camera view is logged for security auditing.
- Don't share your password. If you suspect it's been compromised, ask
  your administrator to reset it immediately.

## Getting help

Contact your PhilVirtualOffice administrator for: new camera requests,
audio/PTZ permission changes, additional user accounts for your staff,
or reporting a camera that stays offline.
