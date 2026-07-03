// Minimal ONVIF SOAP client for PTZ control and connectivity testing.
//
// This uses standard ONVIF WS-UsernameToken authentication with credentials
// the client/owner has provided. It performs no discovery of, or access to,
// devices other than the configured host, and no credential guessing.
const crypto = require('crypto');

function wsSecurityHeader(username, password) {
  const nonce = crypto.randomBytes(16);
  const created = new Date().toISOString();
  const digest = crypto
    .createHash('sha1')
    .update(Buffer.concat([nonce, Buffer.from(created), Buffer.from(password)]))
    .digest('base64');
  return `
  <s:Header>
    <Security xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd" s:mustUnderstand="1">
      <UsernameToken>
        <Username>${escapeXml(username)}</Username>
        <Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">${digest}</Password>
        <Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">${nonce.toString('base64')}</Nonce>
        <Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">${created}</Created>
      </UsernameToken>
    </Security>
  </s:Header>`;
}

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;',
  })[c]);
}

function envelope(header, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope">${header}
  <s:Body xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">${body}</s:Body>
</s:Envelope>`;
}

async function soapRequest(url, xml) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/soap+xml; charset=utf-8' },
    body: xml,
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  if (!res.ok) {
    const fault = /<[\w:]*Text[^>]*>([^<]+)</.exec(text);
    throw new Error(`ONVIF request failed (${res.status})${fault ? `: ${fault[1]}` : ''}`);
  }
  return text;
}

function deviceServiceUrl(host, port) {
  return `http://${host}:${port || 80}/onvif/device_service`;
}

/** Fetch service XAddrs (Media, PTZ) via GetCapabilities. */
async function getCapabilities({ host, port, username, password }) {
  const xml = envelope(
    wsSecurityHeader(username, password),
    `<GetCapabilities xmlns="http://www.onvif.org/ver10/device/wsdl"><Category>All</Category></GetCapabilities>`
  );
  const text = await soapRequest(deviceServiceUrl(host, port), xml);
  const media = /<[\w:]*Media>[\s\S]*?<[\w:]*XAddr>([^<]+)<[\s\S]*?<\/[\w:]*Media>/.exec(text);
  const ptz = /<[\w:]*PTZ>[\s\S]*?<[\w:]*XAddr>([^<]+)<[\s\S]*?<\/[\w:]*PTZ>/.exec(text);
  return {
    mediaXAddr: media ? media[1] : deviceServiceUrl(host, port),
    ptzXAddr: ptz ? ptz[1] : null,
  };
}

/** Get the first media profile token (used as PTZ target). */
async function getFirstProfileToken(cam, mediaXAddr) {
  const xml = envelope(
    wsSecurityHeader(cam.username, cam.password),
    `<GetProfiles xmlns="http://www.onvif.org/ver10/media/wsdl"/>`
  );
  const text = await soapRequest(mediaXAddr, xml);
  const m = /Profiles[^>]*token="([^"]+)"/.exec(text);
  if (!m) throw new Error('No ONVIF media profiles found');
  return m[1];
}

const PTZ_VECTORS = {
  up: { x: 0, y: 0.5, zoom: 0 },
  down: { x: 0, y: -0.5, zoom: 0 },
  left: { x: -0.5, y: 0, zoom: 0 },
  right: { x: 0.5, y: 0, zoom: 0 },
  zoom_in: { x: 0, y: 0, zoom: 0.5 },
  zoom_out: { x: 0, y: 0, zoom: -0.5 },
};

const PTZ_ACTIONS = [...Object.keys(PTZ_VECTORS), 'home', 'stop'];

/**
 * Send a PTZ command to a camera.
 * @param {{host, port, username, password}} cam
 * @param {string} action one of PTZ_ACTIONS
 */
async function sendPtzCommand(cam, action) {
  if (!PTZ_ACTIONS.includes(action)) throw new Error(`Unsupported PTZ action: ${action}`);

  const caps = await getCapabilities(cam);
  if (!caps.ptzXAddr) throw new Error('Camera does not report an ONVIF PTZ service');
  const profileToken = await getFirstProfileToken(cam, caps.mediaXAddr);

  let body;
  if (action === 'stop') {
    body = `<Stop xmlns="http://www.onvif.org/ver20/ptz/wsdl">
      <ProfileToken>${escapeXml(profileToken)}</ProfileToken>
      <PanTilt>true</PanTilt><Zoom>true</Zoom>
    </Stop>`;
  } else if (action === 'home') {
    body = `<GotoHomePosition xmlns="http://www.onvif.org/ver20/ptz/wsdl">
      <ProfileToken>${escapeXml(profileToken)}</ProfileToken>
    </GotoHomePosition>`;
  } else {
    const v = PTZ_VECTORS[action];
    body = `<ContinuousMove xmlns="http://www.onvif.org/ver20/ptz/wsdl">
      <ProfileToken>${escapeXml(profileToken)}</ProfileToken>
      <Velocity>
        <PanTilt x="${v.x}" y="${v.y}" xmlns="http://www.onvif.org/ver10/schema"/>
        <Zoom x="${v.zoom}" xmlns="http://www.onvif.org/ver10/schema"/>
      </Velocity>
    </ContinuousMove>`;
  }

  await soapRequest(caps.ptzXAddr, envelope(wsSecurityHeader(cam.username, cam.password), body));
  return { ok: true, action };
}

/** Test ONVIF connectivity/credentials by calling GetDeviceInformation. */
async function testOnvifConnection(cam) {
  const xml = envelope(
    wsSecurityHeader(cam.username, cam.password),
    `<GetDeviceInformation xmlns="http://www.onvif.org/ver10/device/wsdl"/>`
  );
  const text = await soapRequest(deviceServiceUrl(cam.host, cam.port), xml);
  const grab = (tag) => {
    const m = new RegExp(`<[\\w:]*${tag}>([^<]*)<`).exec(text);
    return m ? m[1] : null;
  };
  return {
    ok: true,
    manufacturer: grab('Manufacturer'),
    model: grab('Model'),
    firmware_version: grab('FirmwareVersion'),
  };
}

module.exports = { sendPtzCommand, testOnvifConnection, PTZ_ACTIONS };
