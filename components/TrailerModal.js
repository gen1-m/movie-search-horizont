import { useEffect, useRef, useState } from "react";

const QUALITY_LABELS = {
  highres: "4K",
  hd2160: "4K",
  hd1440: "1440p",
  hd1080: "1080p",
  hd720: "720p",
  large: "480p",
  medium: "360p",
  small: "240p",
};

function formatTime(seconds) {
  if (!seconds || Number.isNaN(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export default function TrailerModal({ trailerId, title, onClose }) {
  const modalContainerRef = useRef(null);
  const playerHostRef = useRef(null);
  const playerRef = useRef(null);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isEnded, setIsEnded] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(80);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [playbackRates, setPlaybackRates] = useState([0.5, 0.75, 1, 1.25, 1.5, 2]);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [qualityLabel, setQualityLabel] = useState("");

  const togglePlay = () => {
    if (!playerRef.current || !isReady) return;
    if (isPlaying) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
    } else {
      if (isEnded) {
        playerRef.current.seekTo(0, true);
        setIsEnded(false);
      }
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  };

  /* Keyboard shortcuts: ESC to exit, Space to play/pause */
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === " " && isReady) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isReady, isPlaying, isEnded, onClose]);

  /* Load YouTube IFrame API & mount chromeless player */
  useEffect(() => {
    if (!trailerId) return;
    let destroyed = false;

    const initPlayer = () => {
      if (destroyed || !playerHostRef.current || !window.YT?.Player) return;

      playerRef.current = new window.YT.Player(playerHostRef.current, {
        videoId: trailerId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          iv_load_policy: 3,
          playsinline: 1,
        },
        events: {
          onReady: (event) => {
            if (destroyed) return;
            setIsReady(true);
            setDuration(event.target.getDuration() || 0);
            event.target.setVolume(80);

            const rates = event.target.getAvailablePlaybackRates?.();
            if (Array.isArray(rates) && rates.length > 0) {
              setPlaybackRates(rates);
            }

            const rawQuality = event.target.getPlaybackQuality?.();
            if (rawQuality && QUALITY_LABELS[rawQuality]) {
              setQualityLabel(QUALITY_LABELS[rawQuality]);
            }

            event.target.playVideo();
          },
          onPlaybackQualityChange: (event) => {
            if (destroyed) return;
            setQualityLabel(QUALITY_LABELS[event.data] || "");
          },
          onStateChange: (event) => {
            if (destroyed) return;
            if (event.data === 1) {
              setIsPlaying(true);
              setIsEnded(false);
              setDuration(event.target.getDuration() || 0);
            } else if (event.data === 2) {
              setIsPlaying(false);
            } else if (event.data === 0) {
              event.target.seekTo(0, true);
              event.target.pauseVideo();
              setCurrentTime(0);
              setIsPlaying(false);
              setIsEnded(true);
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      initPlayer();
    } else {
      const existingScript = document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (!existingScript) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.body.appendChild(tag);
      }
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (prevCallback) prevCallback();
        initPlayer();
      };
    }

    return () => {
      destroyed = true;
      if (playerRef.current?.destroy) {
        playerRef.current.destroy();
      }
    };
  }, [trailerId]);

  /* Poll playback timestamp for custom scrubber */
  useEffect(() => {
    if (!isReady || !isPlaying) return;
    const interval = setInterval(() => {
      const time = playerRef.current?.getCurrentTime?.();
      if (typeof time === "number") setCurrentTime(time);
    }, 200);
    return () => clearInterval(interval);
  }, [isReady, isPlaying]);

  const handleSeek = (e) => {
    if (!playerRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const nextTime = ratio * duration;
    playerRef.current.seekTo(nextTime, true);
    setCurrentTime(nextTime);
    setIsEnded(false);
  };

  const handleSpeedChange = (e) => {
    const nextRate = Number(e.target.value);
    setPlaybackRate(nextRate);
    playerRef.current?.setPlaybackRate?.(nextRate);
  };

  const toggleMute = () => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unMute();
      playerRef.current.setVolume(volume || 80);
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };

  const handleVolumeChange = (e) => {
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    if (!playerRef.current) return;
    playerRef.current.setVolume(nextVol);
    if (nextVol === 0) {
      playerRef.current.mute();
      setIsMuted(true);
    } else if (isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
    }
  };

  const toggleFullscreen = () => {
    if (!modalContainerRef.current) return;
    if (!document.fullscreenElement) {
      modalContainerRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const handleOpenYouTube = () => {
    if (playerRef.current && isPlaying) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
    }
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    /* Dimmed + Blurred Backdrop (clicking outside intentionally does NOT exit) */
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/70 backdrop-blur-md">
      <div ref={modalContainerRef} className="relative w-full max-w-5xl">
        {/* Top Header & Explicit Exit Control */}
        <div className="flex items-center justify-between mb-2.5 px-1">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-200 drop-shadow">
              {title} &middot; Official Trailer
            </span>
            {qualityLabel && (
              <span className="px-1.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-yellow-400">
                {qualityLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close trailer"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-neutral-950/90 border border-neutral-700 text-xs font-bold uppercase tracking-widest text-neutral-200 hover:border-yellow-400 hover:text-yellow-400 transition"
          >
            <span>Close</span>
            <kbd className="text-[10px] text-amber-200">ESC</kbd>
          </button>
        </div>

        {/* Video Frame + Custom Control Deck */}
        <div className="rounded-md overflow-hidden bg-black border border-neutral-800 shadow-2xl">
          <div className="relative aspect-video w-full bg-black overflow-hidden">
            {/* Overscaled YouTube IFrame Wrapper: crops out top title bar, bottom watermark & More Videos shelf */}
            <div className="absolute inset-0 scale-[1.35] pointer-events-none">
              <div ref={playerHostRef} className="w-full h-full" />
            </div>

            {/* Matte Cover when Loading, Paused, or Ended (blocks YouTube pause/end overlays) */}
            {(!isReady || !isPlaying) && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-neutral-950/85 backdrop-blur-sm transition-opacity">
                {!isReady ? (
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-200 animate-pulse">
                    Loading Stream...
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="flex items-center gap-2.5 px-6 py-3 rounded-md bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-widest hover:bg-amber-200 transition active:scale-95 shadow-lg"
                  >
                    <span>&#9654;</span>
                    <span>{isEnded ? "Replay Trailer" : "Resume Trailer"}</span>
                  </button>
                )}
              </div>
            )}

            {/* Transparent Click Shield while playing */}
            {isReady && isPlaying && (
              <button
                type="button"
                onClick={togglePlay}
                onDoubleClick={toggleFullscreen}
                aria-label="Pause trailer"
                className="absolute inset-0 z-10 w-full h-full cursor-pointer bg-transparent focus:outline-none"
              />
            )}
          </div>

          {/* Custom Matte Control Bar */}
          <div className="px-4 py-3 bg-neutral-950 border-t border-neutral-800 space-y-2.5">
            {/* Scrubber Bar */}
            <div
              onClick={handleSeek}
              role="slider"
              aria-label="Seek timeline"
              aria-valuemin={0}
              aria-valuemax={Math.floor(duration)}
              aria-valuenow={Math.floor(currentTime)}
              tabIndex={0}
              className="group relative h-1.5 w-full rounded-full bg-neutral-800 cursor-pointer"
            >
              <div
                style={{ width: `${progressPercent}%` }}
                className="h-full rounded-full bg-yellow-400 group-hover:bg-amber-200 transition-all"
              />
            </div>

            {/* Buttons & Time Readout */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!isReady}
                  className="px-3 py-1 rounded-sm bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-white hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-40 transition"
                >
                  {isPlaying ? "❚❚ Pause" : isEnded ? "↻ Replay" : "▶ Play"}
                </button>

                <span className="text-xs font-mono text-neutral-400">
                  {formatTime(currentTime)} / {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Playback Speed Selector */}
                <select
                  value={playbackRate}
                  onChange={handleSpeedChange}
                  aria-label="Playback speed"
                  className="px-2 py-1 rounded-sm bg-neutral-900 border border-neutral-700 text-xs font-bold text-neutral-200 hover:border-amber-200 focus:outline-none cursor-pointer transition"
                >
                  {playbackRates.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}x
                    </option>
                  ))}
                </select>

                {/* Mute & Volume Slider */}
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-xs font-bold uppercase tracking-wider text-neutral-300 hover:text-amber-200 transition"
                >
                  {isMuted || volume === 0 ? "Muted" : "Vol"}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Volume"
                  className="w-20 accent-yellow-400 cursor-pointer"
                />

                {/* Icon-Only Fullscreen Button */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label="Toggle fullscreen"
                  title="Fullscreen"
                  className="p-1.5 rounded-sm bg-neutral-900 border border-neutral-700 text-neutral-300 hover:border-amber-200 hover:text-white transition"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"
                    />
                  </svg>
                </button>

                {/* Icon-Only Watch on YouTube Link */}
                <a
                  href={`https://www.youtube.com/watch?v=${trailerId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleOpenYouTube}
                  aria-label="Watch on YouTube"
                  title="Watch on YouTube"
                  className="p-1.5 rounded-sm bg-neutral-900 border border-neutral-700 text-neutral-300 hover:border-amber-200 hover:text-yellow-400 transition"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}