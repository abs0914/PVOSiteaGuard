// Live camera player: WebRTC (WHEP) by default, HLS (hls.js) fallback.
// States: idle → loading → playing | reconnecting | offline | error
import { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import { api } from '../api/client';

async function startWhep(videoEl, whepUrl, audioAllowed) {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  });
  pc.addTransceiver('video', { direction: 'recvonly' });
  if (audioAllowed) pc.addTransceiver('audio', { direction: 'recvonly' });

  pc.ontrack = (ev) => {
    videoEl.srcObject = ev.streams[0];
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const res = await fetch(whepUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/sdp' },
    body: offer.sdp,
  });
  if (!res.ok) {
    pc.close();
    throw new Error(`WHEP handshake failed (${res.status})`);
  }
  await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() });
  return pc;
}

export default function CameraPlayer({ cameraId, active = true, muted = true, className = '' }) {
  const videoRef = useRef(null);
  const pcRef = useRef(null);
  const hlsRef = useRef(null);
  const [state, setState] = useState('idle'); // idle|loading|playing|reconnecting|offline|error
  const [protocol, setProtocol] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const teardown = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current.removeAttribute('src');
    }
  }, []);

  const connect = useCallback(async () => {
    teardown();
    setState('loading');
    setErrorMsg('');
    let stream;
    try {
      stream = await api(`/api/cameras/${cameraId}/stream`);
    } catch (err) {
      setErrorMsg(err.message);
      setState('error');
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    // 1) WebRTC / WHEP (low latency)
    try {
      const pc = await startWhep(video, stream.webrtc_whep_url, stream.audio_allowed);
      pcRef.current = pc;
      setProtocol('webrtc');
      setState('playing');
      pc.onconnectionstatechange = () => {
        if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
          setState('reconnecting');
        }
      };
      return;
    } catch {
      /* fall through to HLS */
    }

    // 2) HLS fallback
    try {
      if (Hls.isSupported()) {
        const hls = new Hls({ liveDurationInfinity: true });
        hlsRef.current = hls;
        hls.loadSource(stream.hls_url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => setState('playing'));
        hls.on(Hls.Events.ERROR, (_e, data) => {
          if (data.fatal) {
            setErrorMsg('Stream unavailable');
            setState('offline');
          }
        });
        setProtocol('hls');
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = stream.hls_url;
        setProtocol('hls');
        setState('playing');
      } else {
        throw new Error('No supported playback method');
      }
    } catch (err) {
      setErrorMsg(err.message);
      setState('error');
    }
  }, [cameraId, teardown]);

  useEffect(() => {
    if (active) connect();
    else {
      teardown();
      setState('idle');
    }
    return teardown;
  }, [active, connect, teardown]);

  // Auto-retry when reconnecting/offline
  useEffect(() => {
    if (!['reconnecting', 'offline'].includes(state) || !active) return;
    const t = setTimeout(connect, 5000);
    return () => clearTimeout(t);
  }, [state, active, connect]);

  return (
    <div className={`relative overflow-hidden bg-black ${className}`}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="h-full w-full object-contain"
      />

      {state !== 'playing' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink-950/80 text-sm">
          {state === 'loading' && (
            <>
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
              <span className="text-slate-400">Connecting…</span>
            </>
          )}
          {state === 'reconnecting' && (
            <>
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-yellow-500 border-t-transparent" />
              <span className="text-yellow-400">Reconnecting…</span>
            </>
          )}
          {state === 'offline' && (
            <>
              <span className="text-red-400 font-medium">Camera offline</span>
              <button onClick={connect} className="btn-secondary text-xs">Retry</button>
            </>
          )}
          {state === 'error' && (
            <>
              <span className="text-red-400 font-medium">Stream error</span>
              {errorMsg && <span className="text-xs text-slate-500">{errorMsg}</span>}
              <button onClick={connect} className="btn-secondary text-xs">Retry</button>
            </>
          )}
          {state === 'idle' && <span className="text-slate-500">Paused</span>}
        </div>
      )}

      {state === 'playing' && protocol && (
        <span className="absolute right-2 top-2 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
          {protocol}
        </span>
      )}
    </div>
  );
}
