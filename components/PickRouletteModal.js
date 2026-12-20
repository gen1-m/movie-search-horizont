import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const WHEEL_SIZE = 440;
const RADIUS = WHEEL_SIZE / 2;
const SLICE_COLORS = ["#171717", "#3b0764", "#262626", "#2e1065"];

const FORMAT_OPTIONS = [
  { id: "movie", label: "Movie", desc: "Feature films across TMDB" },
  { id: "tv", label: "TV Series", desc: "Shows, dramas & sitcoms" },
  {
    id: "documentary",
    label: "Documentary",
    desc: "Real stories & deep dives",
  },
  { id: "short", label: "Short Film", desc: "45 min or under" },
];

const MOVIE_GENRES = [
  { id: "", label: "Any Genre" },
  { id: "28", label: "Action" },
  { id: "12", label: "Adventure" },
  { id: "16", label: "Animation" },
  { id: "35", label: "Comedy" },
  { id: "80", label: "Crime" },
  { id: "18", label: "Drama" },
  { id: "14", label: "Fantasy" },
  { id: "27", label: "Horror" },
  { id: "9648", label: "Mystery" },
  { id: "10749", label: "Romance" },
  { id: "878", label: "Sci-Fi" },
  { id: "53", label: "Thriller" },
];

const TV_GENRES = [
  { id: "", label: "Any Genre" },
  { id: "10759", label: "Action & Adventure" },
  { id: "16", label: "Animation" },
  { id: "35", label: "Comedy" },
  { id: "80", label: "Crime" },
  { id: "18", label: "Drama" },
  { id: "10751", label: "Family" },
  { id: "9648", label: "Mystery" },
  { id: "10765", label: "Sci-Fi & Fantasy" },
  { id: "10768", label: "War & Politics" },
];

const DOC_GENRES = [
  { id: "", label: "Any Topic" },
  { id: "80", label: "True Crime" },
  { id: "36", label: "History" },
  { id: "10402", label: "Music" },
  { id: "12", label: "Adventure" },
  { id: "10752", label: "War" },
];

const getKey = (item) => `${item?.mediaType || "movie"}:${item?.imdbID}`;

function truncateLabel(title = "", maxLen = 14) {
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

function getGenresForType(type) {
  if (type === "tv") return TV_GENRES;
  if (type === "documentary") return DOC_GENRES;
  return MOVIE_GENRES;
}

export default function PickRouletteModal({ isOpen, onClose }) {
  // steps: "type" | "genre" | "wheel"
  const [step, setStep] = useState("type");
  const [selectedType, setSelectedType] = useState("movie");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [slices, setSlices] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

  const rotationRef = useRef(0);
  const timerRef = useRef(null);
  const prevWinnerKeyRef = useRef(null);

  const stopTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopTimer();
      setIsSpinning(false);
      setError("");
      setStep("type");
      setWinner(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const startWheelSpin = useCallback((pool) => {
    stopTimer();
    setWinner(null);

    if (!pool.length) {
      setIsSpinning(false);
      return;
    }

    if (pool.length === 1) {
      setWinner(pool[0]);
      prevWinnerKeyRef.current = getKey(pool[0]);
      setIsSpinning(false);
      return;
    }

    const candidates = pool
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => getKey(item) !== prevWinnerKeyRef.current);

    const chosen = candidates[
      Math.floor(Math.random() * candidates.length)
    ] || {
      item: pool[0],
      idx: 0,
    };

    const sliceAngle = 360 / pool.length;
    const centerAngle = chosen.idx * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - centerAngle) % 360;
    const currentMod = rotationRef.current % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const extraTurns = 5 + Math.floor(Math.random() * 2);
    const nextRotation = rotationRef.current + extraTurns * 360 + delta;

    setIsSpinning(true);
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

  const fetchAndSpin = async (type, genreId) => {
    setFetching(true);
    setError("");
    setWinner(null);
    setStep("wheel");

    try {
      const res = await axios.get("/api/roulette", {
        params: {
          type,
          ...(genreId ? { genre: genreId } : {}),
        },
      });
      const items = res.data.items || [];
      if (!items.length) {
        setSlices([]);
        setError("No titles matched that combo. Try another genre or format.");
        return;
      }
      setSlices(items);
      startWheelSpin(items);
    } catch {
      setSlices([]);
      setError("Could not reach TMDB right now. Please try again.");
    } finally {
      setFetching(false);
    }
  };

  if (!isOpen) return null;

  const genres = getGenresForType(selectedType);
  const typeLabel =
    FORMAT_OPTIONS.find((f) => f.id === selectedType)?.label || "Movie";
  const genreLabel =
    genres.find((g) => g.id === selectedGenre)?.label || "Any Genre";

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full rounded-md bg-neutral-950 border overflow-hidden shadow-2xl transition-all duration-300 ${
          step === "wheel" ? "max-w-2xl" : "max-w-lg"
        } ${
          step === "wheel" && winner && !isSpinning
            ? "border-yellow-400 shadow-[0_0_32px_rgba(250,204,21,0.2)]"
            : "border-amber-200/40"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 bg-purple-950 border-b border-amber-200/25 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
            {step === "type" && "Step 1 of 2 · Choose Format"}
            {step === "genre" && `Step 2 of 2 · ${typeLabel} Genre`}
            {step === "wheel" &&
              (fetching
                ? "Digging through TMDB..."
                : isSpinning
                  ? "Spinning the Wheel..."
                  : `${typeLabel} · ${genreLabel}`)}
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

        {/* Step 1: Format */}
        {step === "type" && (
          <div className="p-6 space-y-5">
            <div>
              <h2 className="text-2xl font-neue tracking-wider text-white">
                What are you in the mood for?
              </h2>
              <p className="text-xs text-neutral-400 mt-1">
                Pulls fresh random picks from across TMDB&apos;s catalog—not
                just the trending feed.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedType(opt.id);
                    setSelectedGenre("");
                    setStep("genre");
                  }}
                  className="p-4 rounded-md bg-neutral-900 border border-neutral-800 hover:border-yellow-400 hover:bg-purple-950/60 text-left transition active:scale-[0.98]"
                >
                  <p className="text-sm font-bold text-white uppercase tracking-wider">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    {opt.desc}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Genre */}
        {step === "genre" && (
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-neue tracking-wider text-white">
                  Pick a {typeLabel} genre
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  Select a genre and we&apos;ll load 12 random titles onto the
                  wheel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("type")}
                className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 hover:text-amber-200 transition shrink-0"
              >
                &larr; Back
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {genres.map((g) => (
                <button
                  key={g.id || "any"}
                  type="button"
                  onClick={() => {
                    setSelectedGenre(g.id);
                    fetchAndSpin(selectedType, g.id);
                  }}
                  className={`px-3.5 py-2 rounded-sm text-xs font-bold uppercase tracking-wider border transition active:scale-95 ${
                    g.id === ""
                      ? "bg-yellow-400 border-yellow-400 text-neutral-950 hover:bg-amber-200"
                      : "bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-yellow-400 hover:text-yellow-400"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Wheel */}
        {step === "wheel" && (
          <div className="p-5 flex flex-col items-center gap-5">
            {fetching ? (
              <div className="py-20 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full border-2 border-neutral-800 border-t-yellow-400 animate-spin" />
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  Loading random {typeLabel.toLowerCase()} picks…
                </p>
              </div>
            ) : error ? (
              <div className="py-12 text-center space-y-4">
                <p className="text-sm text-red-400">{error}</p>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("genre")}
                    className="px-4 py-2 rounded-sm bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-neutral-200 hover:border-amber-200 transition"
                  >
                    Change Genre
                  </button>
                  <button
                    type="button"
                    onClick={() => fetchAndSpin(selectedType, selectedGenre)}
                    className="px-4 py-2 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition"
                  >
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="w-full flex items-center justify-between">
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => setStep("type")}
                    className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 hover:text-amber-200 disabled:opacity-40 transition"
                  >
                    &larr; Change Filters
                  </button>
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => fetchAndSpin(selectedType, selectedGenre)}
                    className="text-[11px] font-bold uppercase tracking-wider text-amber-200 hover:text-yellow-400 disabled:opacity-40 transition"
                  >
                    New Batch &#x21bb;
                  </button>
                </div>

                <div className="relative w-[320px] h-[320px] sm:w-[440px] sm:h-[440px] select-none">
                  <div
                    aria-hidden="true"
                    className="absolute left-1/2 -top-3 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-yellow-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
                  />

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
                          winner &&
                          !isSpinning &&
                          getKey(winner) === getKey(item);
                        const fill = isWinnerSlice
                          ? "#facc15"
                          : SLICE_COLORS[idx % SLICE_COLORS.length];
                        const textColor = isWinnerSlice ? "#0a0a0a" : "#fef3c7";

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
                              d={buildWedgePath(
                                RADIUS,
                                RADIUS,
                                RADIUS,
                                start,
                                end,
                              )}
                              fill={fill}
                              stroke="#525252"
                              strokeWidth="1"
                            />
                            <text
                              x={labelPos.x}
                              y={labelPos.y}
                              fill={textColor}
                              fontSize={slices.length > 8 ? "12" : "13.5"}
                              fontWeight="700"
                              textAnchor="middle"
                              dominantBaseline="middle"
                              transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                            >
                              {truncateLabel(
                                item.Title,
                                slices.length > 8 ? 17 : 20,
                              )}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <button
                    type="button"
                    disabled={isSpinning || slices.length < 2}
                    onClick={() => startWheelSpin(slices)}
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-16 h-16 rounded-full bg-neutral-950 border-2 border-yellow-400 text-[11px] font-bold uppercase tracking-wider text-yellow-400 hover:bg-yellow-400 hover:text-neutral-950 disabled:opacity-60 transition active:scale-95 shadow-lg"
                  >
                    {isSpinning ? "•••" : "Spin"}
                  </button>
                </div>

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
                          {isTV ? "TV Series" : typeLabel}
                        </span>
                        {winner.imdbRating && winner.imdbRating !== "N/A" && (
                          <span className="text-[11px] font-bold text-yellow-400">
                            ★ {winner.imdbRating}
                          </span>
                        )}
                        {winner.Year && winner.Year !== "N/A" && (
                          <span className="text-[11px] text-neutral-400">
                            {winner.Year}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-neue tracking-wider text-white leading-tight truncate">
                        {winner.Title}
                      </h3>
                      {winner.providers?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {winner.providers.map((p) => (
                            <span
                              key={p}
                              className="px-1.5 py-0.5 rounded-sm bg-purple-950/90 border border-amber-200/30 text-[9px] font-bold uppercase tracking-wider text-amber-200"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <Link
                          href={detailHref}
                          onClick={onClose}
                          className="px-3 py-1.5 rounded-sm bg-yellow-400 text-neutral-950 text-[11px] font-bold uppercase tracking-wider hover:bg-amber-200 transition"
                        >
                          Open Details &rarr;
                        </Link>
                        {slices.length > 1 && (
                          <button
                            type="button"
                            onClick={() => startWheelSpin(slices)}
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
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}