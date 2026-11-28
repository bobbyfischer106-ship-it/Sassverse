import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getAuthToken } from '../lib/api';

interface VoiceNotePlayerProps {
  attachmentUrl: string;
  durationMs?: number;
  waveform?: number[];
  isMine?: boolean;
}

const FALLBACK_BARS = [
  0.28, 0.55, 0.42, 0.85, 0.64, 0.38, 0.72, 0.92, 0.5, 0.35, 0.68, 0.8, 0.45, 0.6, 0.88, 0.52,
  0.34, 0.74, 0.58, 0.4, 0.66, 0.48, 0.3, 0.42,
];

function formatDuration(sec: number): string {
  const clean = Math.max(0, Math.floor(sec));
  const m = Math.floor(clean / 60);
  const s = clean % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function VoiceNotePlayer({
  attachmentUrl,
  durationMs,
  waveform,
  isMine,
}: VoiceNotePlayerProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(
    durationMs ? Math.max(1, durationMs / 1000) : 0,
  );
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [loadFailed, setLoadFailed] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bars = waveform && waveform.length >= 8 ? waveform : FALLBACK_BARS;

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const token = getAuthToken();

    fetch(attachmentUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active) return;
        if (!blob) {
          setLoadFailed(true);
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachmentUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !blobUrl) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const handleSeek = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const target = Math.max(0, Math.min(totalDuration, ratio * totalDuration));
    audio.currentTime = target;
    setCurrentTime(target);
  };

  const cycleSpeed = () => {
    setSpeed((prev) => (prev === 1 ? 1.5 : prev === 1.5 ? 2 : 1));
  };

  const progress = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;

  return (
    <div className="flex min-w-[215px] max-w-[290px] items-center gap-2.5 py-0.5 sm:min-w-[245px]">
      {blobUrl && (
        <audio
          ref={audioRef}
          src={blobUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setTotalDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => {
            setPlaying(false);
            setCurrentTime(0);
          }}
        />
      )}

      <button
        type="button"
        onClick={togglePlay}
        disabled={!blobUrl || loadFailed}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
          isMine
            ? 'bg-white text-[#5b21b6] hover:bg-white/90'
            : 'bg-[#8b5cf6] text-white hover:bg-[#7c3aed]'
        } disabled:opacity-40`}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
      </button>

      <div className="min-w-0 flex-1">
        <div
          className="flex h-7 cursor-pointer items-center gap-[2.5px]"
          role="slider"
          aria-label="Voice note progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
            handleSeek(ratio);
          }}
        >
          {bars.map((amp, idx) => {
            const barRatio = (idx + 0.5) / bars.length;
            const active = barRatio <= progress;
            const hPx = Math.max(4, Math.round(amp * 24));
            return (
              <span
                key={idx}
                className={`flex-1 rounded-full transition-colors ${
                  active
                    ? isMine
                      ? 'bg-white'
                      : 'bg-[#22d3ee]'
                    : isMine
                      ? 'bg-white/35'
                      : 'bg-white/25'
                }`}
                style={{ height: `${hPx}px` }}
              />
            );
          })}
        </div>

        <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num opacity-85">
          <span>
            {loadFailed
              ? 'Audio unavailable'
              : `${formatDuration(playing ? currentTime : currentTime || totalDuration)}`}
            {!loadFailed && totalDuration > 0 && playing ? ` / ${formatDuration(totalDuration)}` : ''}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-black/40"
            title="Playback speed"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}
