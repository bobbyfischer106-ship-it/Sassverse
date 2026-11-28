import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SassverseRealtimeClient } from '../lib/api';
import type { ActiveCallState, CallParticipant, Profile } from '../shared/types';
import { AvatarBadge } from '../three/AvatarCanvas';

interface CallStageProps {
  call: ActiveCallState;
  profile: Profile;
  realtime: SassverseRealtimeClient;
  onHangUp: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function RemoteMediaTile({
  participant,
  stream,
}: {
  participant: CallParticipant;
  stream: MediaStream | undefined;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasLiveVideo =
    participant.video_enabled &&
    Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled));

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
    if (audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [stream, hasLiveVideo]);

  return (
    <div className="relative flex min-h-[168px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/12 bg-[#121224] p-4">
      <audio ref={audioRef} autoPlay playsInline />
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="h-full max-h-64 w-full rounded-xl object-cover"
        />
      ) : (
        <div className="flex flex-col items-center gap-2.5 py-2">
          <div className="relative">
            <AvatarBadge config={participant.avatar_config} size={68} />
            {!participant.muted && (
              <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#0b0b14] bg-[#22d3ee] text-[#05050a]">
                <Volume2 className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
          <p className="font-display text-sm font-semibold text-white">
            {participant.display_name}
          </p>
          <p className="text-[11px] text-[#a1a1ba]">
            {participant.muted ? 'Mic muted' : 'Audio connected'}
          </p>
        </div>
      )}

      <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-lg bg-black/65 px-2 py-1 text-[11px] font-medium text-white">
        <span>{participant.display_name}</span>
        {participant.muted && <MicOff className="h-3 w-3 text-rose-400" />}
      </div>
    </div>
  );
}

export function CallStage({ call, profile, realtime, onHangUp }: CallStageProps) {
  const [muted, setMuted] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(call.mode === 'video');
  const [minimized, setMinimized] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, videoEnabled, minimized]);

  // Live call duration timer
  useEffect(() => {
    const startMs = Date.parse(call.started_at) || Date.now();
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [call.started_at]);

  // Acquire local audio / video stream cleanly with fallback
  useEffect(() => {
    let active = true;
    const wantVideo = call.mode === 'video';

    async function setupMedia() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (active) {
          setMediaNotice('Browser media capture unavailable in this context — joined in listen-only mode.');
          setMuted(true);
          setVideoEnabled(false);
          realtime.sendCallMediaState(call.conversation_id, { muted: true, video_enabled: false });
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantVideo ? { facingMode: 'user', width: { ideal: 640 } } : false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        // Attach tracks to any existing peer connections
        for (const pc of peersRef.current.values()) {
          for (const track of stream.getTracks()) {
            const already = pc.getSenders().some((s) => s.track?.id === track.id);
            if (!already) pc.addTrack(track, stream);
          }
        }
      } catch {
        // Fallback to audio-only if video camera failed
        if (wantVideo) {
          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            if (!active) {
              audioOnly.getTracks().forEach((t) => t.stop());
              return;
            }
            localStreamRef.current = audioOnly;
            setVideoEnabled(false);
            setMediaNotice('Camera unavailable — switched to voice-only mode.');
            realtime.sendCallMediaState(call.conversation_id, { muted: false, video_enabled: false });
            return;
          } catch {
            // Fall through to listen-only
          }
        }
        if (active) {
          setMuted(true);
          setVideoEnabled(false);
          setMediaNotice('Microphone permission blocked or absent — joined in listen-only mode.');
          realtime.sendCallMediaState(call.conversation_id, { muted: true, video_enabled: false });
        }
      }
    }

    void setupMedia();

    return () => {
      active = false;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setLocalStream(null);
      for (const pc of peersRef.current.values()) {
        pc.close();
      }
      peersRef.current.clear();
      pendingIceRef.current.clear();
    };
  }, [call.call_id, call.conversation_id, call.mode, realtime]);

  // Helper to create or fetch peer connection for remote participant
  const getOrCreatePeer = (remoteUserId: string): RTCPeerConnection => {
    const existing = peersRef.current.get(remoteUserId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    peersRef.current.set(remoteUserId, pc);

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        realtime.sendCallSignal(call.conversation_id, remoteUserId, 'ice', e.candidate.toJSON());
      }
    };

    pc.ontrack = (e) => {
      const incoming = e.streams[0];
      if (!incoming) return;
      setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: incoming }));
    };

    return pc;
  };

  // Initiate offers deterministically (higher user_id initiates to lower user_id)
  useEffect(() => {
    const others = call.participants.filter((p) => p.user_id !== profile.id);
    const activeIds = new Set(others.map((o) => o.user_id));

    for (const [uid, pc] of peersRef.current.entries()) {
      if (!activeIds.has(uid)) {
        pc.close();
        peersRef.current.delete(uid);
        setRemoteStreams((prev) => {
          const next = { ...prev };
          delete next[uid];
          return next;
        });
      }
    }

    for (const peer of others) {
      if (!peersRef.current.has(peer.user_id)) {
        const pc = getOrCreatePeer(peer.user_id);
        if (profile.id > peer.user_id) {
          pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: call.mode === 'video' })
            .then(async (offer) => {
              await pc.setLocalDescription(offer);
              realtime.sendCallSignal(call.conversation_id, peer.user_id, 'offer', offer);
            })
            .catch(() => {});
        }
      }
    }
  }, [call.participants, call.conversation_id, call.mode, profile.id, realtime]);

  // Handle incoming WebRTC signals
  useEffect(() => {
    return realtime.subscribe((event, payload) => {
      if (event !== 'call:signal') return;
      if (String(payload.conversation_id ?? '') !== call.conversation_id) return;
      const fromUserId = String(payload.from_user_id ?? '');
      const signalType = String(payload.signal_type ?? '');
      if (!fromUserId || fromUserId === profile.id) return;

      const pc = getOrCreatePeer(fromUserId);

      if (signalType === 'offer') {
        const sdp = payload.data as RTCSessionDescriptionInit;
        pc.setRemoteDescription(new RTCSessionDescription(sdp))
          .then(async () => {
            const queued = pendingIceRef.current.get(fromUserId) ?? [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingIceRef.current.delete(fromUserId);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            realtime.sendCallSignal(call.conversation_id, fromUserId, 'answer', answer);
          })
          .catch(() => {});
      } else if (signalType === 'answer') {
        const sdp = payload.data as RTCSessionDescriptionInit;
        pc.setRemoteDescription(new RTCSessionDescription(sdp))
          .then(async () => {
            const queued = pendingIceRef.current.get(fromUserId) ?? [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingIceRef.current.delete(fromUserId);
          })
          .catch(() => {});
      } else if (signalType === 'ice') {
        const candidate = payload.data as RTCIceCandidateInit;
        if (pc.remoteDescription) {
          pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          const list = pendingIceRef.current.get(fromUserId) ?? [];
          list.push(candidate);
          pendingIceRef.current.set(fromUserId, list);
        }
      }
    });
  }, [call.conversation_id, profile.id, realtime]);

  const toggleMute = () => {
    const nextMuted = !muted;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMuted(nextMuted);
    realtime.sendCallMediaState(call.conversation_id, {
      muted: nextMuted,
      video_enabled: videoEnabled,
    });
  };

  const toggleVideo = async () => {
    const nextVideo = !videoEnabled;
    const videoTracks = localStreamRef.current?.getVideoTracks() ?? [];
    if (videoTracks.length > 0) {
      videoTracks.forEach((t) => {
        t.enabled = nextVideo;
      });
      setVideoEnabled(nextVideo);
      realtime.sendCallMediaState(call.conversation_id, {
        muted,
        video_enabled: nextVideo,
      });
      return;
    }

    if (nextVideo && navigator.mediaDevices?.getUserMedia) {
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        const track = cam.getVideoTracks()[0];
        if (track) {
          if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream([track]);
          } else {
            localStreamRef.current.addTrack(track);
          }
          setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStreamRef.current;
          }
          for (const [uid, pc] of peersRef.current.entries()) {
            pc.addTrack(track, localStreamRef.current);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            realtime.sendCallSignal(call.conversation_id, uid, 'offer', offer);
          }
          setVideoEnabled(true);
          realtime.sendCallMediaState(call.conversation_id, {
            muted,
            video_enabled: true,
          });
        }
      } catch {
        setMediaNotice('No camera available to enable video.');
      }
    }
  };

  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const otherParticipants = call.participants.filter((p) => p.user_id !== profile.id);

  if (minimized) {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-[#22d3ee]/30 bg-[#12162e] px-3 py-2 text-xs text-white sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
          <span className="truncate font-semibold">
            {call.mode === 'video' ? 'Video Call' : 'Voice Call'} · {formattedTime}
          </span>
          <span className="hidden text-[#a1a1ba] sm:inline">
            ({call.participants.length} in room)
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
              muted ? 'bg-rose-500/25 text-rose-300' : 'bg-white/10 text-white'
            }`}
          >
            {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand call"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onHangUp}
            aria-label="Leave call"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-500"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            End
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-white/12 bg-[#0a0b16] p-3 text-white sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold">
              {call.mode === 'video' ? 'Video Call' : 'Voice Call'} · {call.conversation_title}
            </p>
            <p className="font-mono-num text-[11px] text-[#22d3ee]">
              {otherParticipants.length === 0
                ? `Ringing orbit · ${formattedTime}`
                : `${call.participants.length} connected · ${formattedTime}`}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMinimized(true)}
          aria-label="Minimize call"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#141428] text-[#a1a1ba] hover:text-white"
        >
          <Minimize2 className="h-4 w-4" />
        </button>
      </div>

      {mediaNotice && (
        <p className="mb-2.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
          {mediaNotice}
        </p>
      )}

      {/* Participant Grid */}
      <div
        className={`grid gap-2.5 ${
          otherParticipants.length === 0 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        {otherParticipants.map((p) => (
          <RemoteMediaTile
            key={p.user_id}
            participant={p}
            stream={remoteStreams[p.user_id]}
          />
        ))}

        {/* Local User Tile */}
        <div className="relative flex min-h-[156px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#8b5cf6]/35 bg-[#121024] p-4">
          {videoEnabled && localStream?.getVideoTracks().length ? (
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="h-full max-h-56 w-full -scale-x-100 rounded-xl object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 py-2">
              <AvatarBadge config={profile.avatar_config} size={64} />
              <p className="font-display text-sm font-semibold text-white">
                {profile.display_name} (You)
              </p>
              <p className="text-[11px] text-[#a1a1ba]">
                {otherParticipants.length === 0
                  ? 'Waiting for others to join...'
                  : muted
                    ? 'Muted'
                    : 'Mic live'}
              </p>
            </div>
          )}
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5 rounded-lg bg-black/65 px-2 py-1 text-[11px] font-medium text-white">
            <span>You</span>
            {muted && <MicOff className="h-3 w-3 text-rose-400" />}
          </div>
        </div>
      </div>

      {/* Call Controls */}
      <div className="mt-3 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={toggleMute}
          className={`inline-flex h-11 min-w-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
            muted
              ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40'
              : 'bg-[#17172d] text-white hover:bg-[#21213f]'
          }`}
        >
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          <span>{muted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          onClick={toggleVideo}
          className={`inline-flex h-11 min-w-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
            videoEnabled
              ? 'bg-[#8b5cf6]/30 text-white ring-1 ring-[#8b5cf6]/50'
              : 'bg-[#17172d] text-[#a1a1ba] hover:bg-[#21213f] hover:text-white'
          }`}
        >
          {videoEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          <span>{videoEnabled ? 'Cam On' : 'Cam Off'}</span>
        </button>

        <button
          type="button"
          onClick={onHangUp}
          className="inline-flex h-11 min-w-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-500"
        >
          <PhoneOff className="h-4 w-4" />
          <span>Leave</span>
        </button>
      </div>
    </div>
  );
}
