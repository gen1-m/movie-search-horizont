import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const getKey = (item) => `${item?.mediaType || "movie"}:${item?.imdbID}`;

const MAX_SLICES = 12;
const WHEEL_SIZE = 320;
const RADIUS = WHEEL_SIZE / 2;
const SLICE_COLORS = ["#171717", "#3b0764", "#262626", "#2e1065"];

function dedupePool(items = []) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item?.imdbID) continue;
    const key = getKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function sampleSlices(pool, max = MAX_SLICES) {
  if (pool.length <= max) return pool;
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, max);
}

function truncateLabel(title = "", maxLen = 15) {
  if (title.length <= maxLen) return title;
  return `${title.slice(0, maxLen - 1).trim()}…`;
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(cx, cy, r, startAngle, endAngle) {
  if (endAngle - startAngle >= 360) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x} ${start.y}`,
    `A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

export default function PickRouletteModal({
  isOpen,
  feedPool = [],
  favoritesPool = [],
  onClose,
}) {
  const [source, setSource] = useState("mixed");
  const [slices, setSlices] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState(null);
  const [isSpinning, setIsSpinning] = useState(false);

  const rotationRef = useRef(0);
  const timerRef = useRef(null);
  const prevWinnerKeyRef = useRef(null);

  const mixedPool = useMemo(
    () => dedupePool([...feedPool, ...favoritesPool]),
    [feedPool, favoritesPool],
  );

  const favKeys = useMemo(
    () => new Set(favoritesPool.map((item) => getKey(item))),
    [favoritesPool],
  );

  const activePool = useMemo(() => {
    if (source === "feed") return dedupePool(feedPool);
    if (source === "favorites") return dedupePool(favoritesPool);
    return mixedPool;
  }, [source, feedPool, favoritesPool, mixedPool]);

  const stopTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const spinWheel = useCallback((pool, reshuffle = false) => {
    stopTimer();
    const nextSlices =
      reshuffle || pool.length > MAX_SLICES ? sampleSlices(pool) : pool;

    setSlices(nextSlices);
    setWinner(null);

    if (nextSlices.length === 0) {
      setIsSpinning(false);
      return;
    }

    if (nextSlices.length === 1) {
      setWinner(nextSlices[0]);
      prevWinnerKeyRef.current = getKey(nextSlices[0]);
      setIsSpinning(false);
      return;
    }

    const candidates = nextSlices
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => getKey(item) !== prevWinnerKeyRef.current);

    const chosen =
      candidates[Math.floor(Math.random() * candidates.length)] || {
        item: nextSlices[0],
        idx: 0,
      };

    const sliceAngle = 360 / nextSlices.length;
    const centerAngle = chosen.idx * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - centerAngle) % 360;
    const currentMod = rotationRef.current % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraTurns = 5 + Math.floor(Math.random() * 2); // 5 or 6 full spins
    const nextRotation = rotationRef.current + extraTurns * 360 + delta;

    setIsSpinning(true);
    // Double rAF ensures the browser registers the updated slices before animating rotation
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        rotationRef.current = nextRotation;
        setRotation(nextRotation);
      });
    });

    timerRef.current = setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosen.item);
      prevWinnerKeyRef.current = getKey(chosen.item);
      timerRef.current = null;
    }, 4250);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopTimer();
      setIsSpinning(false);
      return;
    }

    const defaultSource =
      favoritesPool.length > 0 && feedPool.length > 0
        ? "mixed"
        : feedPool.length > 0
          ? "feed"
          : "favorites";
    setSource(defaultSource);

    const initialPool =
      defaultSource === "mixed"
        ? mixedPool
        : defaultSource === "feed"
          ? dedupePool(feedPool)
          : dedupePool(favoritesPool);

    spinWheel(initialPool, true);
    return () => stopTimer();
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSourceChange = (nextSource) => {
    if (nextSource === source || isSpinning) return;
    setSource(nextSource);
    const nextPool =
      nextSource === "feed"
        ? dedupePool(feedPool)
        : nextSource === "favorites"
          ? dedupePool(favoritesPool)
          : mixedPool;
    spinWheel(nextPool, true);
  };

  const sliceAngle = slices.length > 0 ? 360 / slices.length : 360;
  const isTV = winner?.mediaType === "tv";
  const detailHref = winner
    ? isTV
      ? `/tv/${winner.imdbID}`
      : `/movie/${winner.imdbID}`
    : "/";
  const posterSrc =
    winner?.Poster && winner.Poster !== "N/A"
      ? winner.Poster
      : "/movie_icon.png";
  const isFromFavorites = winner ? favKeys.has(getKey(winner)) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg rounded-md bg-neutral-950 border overflow-hidden shadow-2xl transition-all duration-300 ${
          winner && !isSpinning
            ? "border-yellow-400 shadow-[0_0_32px_rgba(250,204,21,0.2)]"
            : "border-amber-200/40"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 bg-purple-950 border-b border-amber-200/25 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
            {isSpinning ? "Spinning the Wheel..." : "Tonight's Pick Roulette"}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roulette"
            className="text-neutral-300 hover:text-white text-base font-bold leading-none"
          >
            &times;
          </button>
        </div>

        {/* Source Tabs */}
        {favoritesPool.length > 0 && feedPool.length > 0 && (
          <div className="px-5 pt-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {[
                { id: "mixed", label: `All (${mixedPool.length})` },
                { id: "feed", label: `Feed (${feedPool.length})` },
                { id: "favorites", label: `Favs (${favoritesPool.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isSpinning}
                  onClick={() => handleSourceChange(tab.id)}
                  className={`px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider border transition disabled:opacity-50 ${
                    source === tab.id
                      ? "bg-yellow-400 border-yellow-400 text-neutral-950"
                      : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {activePool.length > MAX_SLICES && (
              <span className="text-[10px] text-neutral-500">
                Showing {MAX_SLICES} random
              </span>
            )}
          </div>
        )}

        {/* Wheel */}
        {slices.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-400">
            No titles available to spin.
          </div>
        ) : (
          <div className="p-5 flex flex-col items-center gap-5">
            <div className="relative w-[296px] h-[296px] sm:w-[320px] sm:h-[320px] select-none">
              {/* Top Pointer */}
              <div
                aria-hidden="true"
                className="absolute left-1/2 -top-2.5 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[18px] border-t-yellow-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
              />

              {/* Rotating SVG Wheel */}
              <div
                className="w-full h-full rounded-full overflow-hidden border-[3px] border-amber-200/60 shadow-inner"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning
                    ? "transform 4.2s cubic-bezier(0.12, 0.85, 0.12, 1)"
                    : "none",
                }}
              >
                <svg
                  viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
                  className="w-full h-full"
                >
                  {slices.map((item, idx) => {
                    const start = idx * sliceAngle;
                    const end = start + sliceAngle;
                    const mid = start + sliceAngle / 2;
                    const isWinnerSlice =
                      winner && !isSpinning && getKey(winner) === getKey(item);
                    const fill = isWinnerSlice
                      ? "#facc15"
                      : SLICE_COLORS[idx % SLICE_COLORS.length];
                    const textColor = isWinnerSlice ? "#0a0a0a" : "#fef3c7";

                    // Position label along the spoke pointing outward from center
                    const labelRadius = RADIUS * 0.62;
                    const labelPos = polarToCartesian(
                      RADIUS,
                      RADIUS,
                      labelRadius,
                      mid,
                    );

                    return (
                      <g key={getKey(item)}>
                        <path
                          d={buildWedgePath(RADIUS, RADIUS, RADIUS, start, end)}
                          fill={fill}
                          stroke="#525252"
                          strokeWidth="1"
                        />
                        <text
                          x={labelPos.x}
                          y={labelPos.y}
                          fill={textColor}
                          fontSize={slices.length > 8 ? "9.5" : "11"}
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                        >
                          {truncateLabel(item.Title, slices.length > 8 ? 13 : 16)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Center Spin Button */}
              <button
                type="button"
                disabled={isSpinning || activePool.length < 2}
                onClick={() => spinWheel(activePool, activePool.length > MAX_SLICES)}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-14 h-14 rounded-full bg-neutral-950 border-2 border-yellow-400 text-[10px] font-bold uppercase tracking-wider text-yellow-400 hover:bg-yellow-400 hover:text-neutral-950 disabled:opacity-60 transition active:scale-95 shadow-lg"
              >
                {isSpinning ? "•••" : "Spin"}
              </button>
            </div>

            {/* Result Card */}
            {winner && !isSpinning ? (
              <div className="w-full p-3.5 rounded-md bg-neutral-900 border border-yellow-400/50 flex gap-3.5 items-center">
                <img
                  src={posterSrc}
                  alt={winner.Title}
                  className="w-16 aspect-[2/3] object-cover rounded-sm border border-neutral-800 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded-sm bg-neutral-950 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                      {isTV ? "TV Series" : "Movie"}
                    </span>
                    {isFromFavorites && (
                      <span className="px-1.5 py-0.5 rounded-sm bg-red-950/90 border border-red-400/40 text-[10px] font-bold uppercase tracking-wider text-red-300">
                        ♥ Fav
                      </span>
                    )}
                    {winner.imdbRating && winner.imdbRating !== "N/A" && (
                      <span className="text-[11px] font-bold text-yellow-400">
                        ★ {winner.imdbRating}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-neue tracking-wider text-white leading-tight truncate">
                    {winner.Title}
                  </h3>
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <Link
                      href={detailHref}
                      onClick={onClose}
                      className="px-3 py-1.5 rounded-sm bg-yellow-400 text-neutral-950 text-[11px] font-bold uppercase tracking-wider hover:bg-amber-200 transition"
                    >
                      Open Details &rarr;
                    </Link>
                    {activePool.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          spinWheel(activePool, activePool.length > MAX_SLICES)
                        }
                        className="px-3 py-1.5 rounded-sm bg-neutral-950 border border-neutral-700 text-[11px] font-bold uppercase tracking-wider text-neutral-200 hover:border-amber-200/60 hover:text-amber-200 transition"
                      >
                        Spin Again
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                {isSpinning ? "Good luck…" : "Tap Spin in the center"}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}