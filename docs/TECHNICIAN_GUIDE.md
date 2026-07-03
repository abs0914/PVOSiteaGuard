# PVO SiteGuard — Technician Camera Preparation Guide

This guide covers preparing V380-class cameras so they expose an RTSP or
ONVIF stream that PVO SiteGuard can ingest.

## Authorization policy (read first)

- Work **only** on cameras owned by the client or by PhilVirtualOffice.
- **Written authorization** must be on file before any modification, RTSP
  activation, or firmware replacement. The pairing app requires you to
  attest to this, and the attestation is recorded server-side.
- **Never** bypass another owner's credentials or cloud account, attempt
  password recovery on devices you don't administer, or access third-party
  systems. This guide intentionally contains no such methods.
- If ownership or authorization is unclear, **stop** and escalate to your
  PVO supervisor.

## Step 1 — Confirm ownership and authorization

Verify the client's signed authorization covers this specific device and
the intended work (RTSP activation and/or firmware replacement).

## Step 2 — Identify the exact hardware

Record in the pairing app:

- **Model** (label on the device and V380 app device info, e.g. "V380 Pro Q6")
- **Chipset** — check the V380 app device info, vendor documentation, or the
  board marking if the case is legitimately opened (common families:
  Ingenic T31, HiSilicon Hi35xx, Bestechnic BL-M7601)
- **Firmware version** — from the V380 app
- Current app access (account holding the device)

The chipset determines everything: whether official RTSP exists and whether
open firmware is even an option.

## Step 3 — Try official / non-destructive activation FIRST

1. In the V380 Pro app, check device settings for an **RTSP / ONVIF /
   "third-party access"** toggle. Newer firmware on some models exposes this
   directly.
2. Check the vendor's documentation or support channel for an official RTSP
   path or a vendor-supplied firmware that enables it.
3. Common (documented) RTSP URL shapes to try with the device's own
   credentials once enabled:
   - `rtsp://<user>:<pass>@<ip>:554/live/ch00_0` (main stream)
   - `rtsp://<user>:<pass>@<ip>:554/live/ch01_0` (sub stream)
4. Test with VLC (*Media → Open Network Stream*), ONVIF Device Manager, or:

   ```bash
   ffprobe -rtsp_transport tcp "rtsp://user:pass@<ip>:554/live/ch00_0"
   ```

If official activation works, skip to Step 6.

## Step 4 — Open firmware (only if required and compatible)

Some models cannot expose RTSP on stock firmware. For those, open firmware
such as **OpenIPC** may be an option — subject to all of the following:

- The device is owned/authorized per the policy above.
- The **exact chipset and sensor** are on the open-firmware project's
  supported-hardware list. Verify before flashing — a mismatch bricks
  the device.
- The client has been informed in writing that flashing **may permanently
  brick the camera and voids the warranty**, and has accepted that risk.

Follow the open-firmware project's official installation documentation for
your chipset. Use only official images from the project's releases. Do not
proceed if the procedure requires circumventing any protection you are not
authorized to modify.

## Step 5 — Validate the stream

After activation (official or open firmware):

1. **VLC**: stream plays, correct resolution, stable for several minutes.
2. **ffprobe**: reports the video codec (H.264/H.265) and resolution.
3. **ONVIF Device Manager** (if ONVIF enabled): device info and PTZ respond.
4. Confirm the stream is reachable **from the VPS** — use the pairing app's
   "Test RTSP" (which probes from the server) or the site's network tunnel.

## Step 6 — Register via the pairing app

1. Ask the PVO admin to generate a **pairing QR** for the site
   (dashboard → Sites Management → Pairing QR). Tokens are single-use and
   expire (default 60 minutes).
2. In the **PVO SiteGuard Pairing** app: log in → scan the QR → confirm the
   site → complete the checklist → enter model/chipset/firmware → test
   RTSP (and ONVIF if available) → name the camera → register.
3. Registration is blocked unless the RTSP test passed and the
   ownership/authorization checklist items are confirmed.
4. Confirm with the admin/monitor that the camera appears online in the
   dashboard grid before leaving site.

## Checklist (as enforced in the app)

- [ ] Camera owned by client/PVO, written authorization on file *(required)*
- [ ] Authorization covers RTSP activation / firmware changes *(required)*
- [ ] Camera reset and accessible
- [ ] V380 app access available
- [ ] Official RTSP/ONVIF activation attempted first
- [ ] If open firmware needed: chipset compatibility confirmed BEFORE flashing
- [ ] RTSP stream verified in VLC/FFmpeg
- [ ] Stream reachable from VPS or through network tunnel
- [ ] Registered in PVO SiteGuard

## Networking notes

- Cameras usually sit behind the site's NAT. The VPS must be able to reach
  the RTSP endpoint: use the site's static IP + port-forward (restrict the
  source to the VPS IP in the router firewall), or a VPN/tunnel
  (e.g. WireGuard) from the site network to the VPS.
- Prefer TCP transport for RTSP over WAN links (SiteGuard probes and pulls
  with `rtsp_transport tcp`).
- Give each camera a DHCP reservation or static IP so the registered RTSP
  URL stays valid.
