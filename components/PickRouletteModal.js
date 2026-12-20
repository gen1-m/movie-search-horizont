import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const ROW_HEIGHT = 196;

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

function getGenresForType(type) {
  if (type === "tv") return TV_GENRES;
  if (type === "documentary") return DOC_GENRES;
  return MOVIE_GENRES;
}

function buildReel(pool, winnerItem) {
  const repeated = [];
  const loops = Math.max(3, Math.ceil(36 / pool.length));
  for (let i = 0; i < loops; i += 1) {
    for (const item of pool) {
      repeated.push(item);
    }
  }
  const targetIndex = repeated.length;
  repeated.push(winnerItem);
  return { strip: repeated, targetIndex };
}

export default function PickRouletteModal({ isOpen, onClose }) {
  // steps: "type" | "genre" | "slot"
  const [step, setStep] = useState("type");
  const [selectedType, setSelectedType] = useState("movie");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [pool, setPool] = useState([]);
  const [reelItems, setReelItems] = useState([]);
  const [offsetY, setOffsetY] = useState(0);
  const [animateTransition, setAnimateTransition] = useState(false);
  const [winner, setWinner] = useState(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

  const timerRef = useRef(null);
  const leverTimerRef = useRef(null);
  const prevWinnerKeyRef = useRef(null);

  const stopTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (leverTimerRef.current) {
      clearTimeout(leverTimerRef.current);
      leverTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopTimers();
      setIsSpinning(false);
      setLeverPulled(false);
      setAnimateTransition(false);
      setOffsetY(0);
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

  const startSlotSpin = useCallback((items) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setWinner(null);

    if (!items.length) {
      setIsSpinning(false);
      return;
    }

    if (items.length === 1) {
      setReelItems(items);
      setAnimateTransition(false);
      setOffsetY(0);
      setWinner(items[0]);
      prevWinnerKeyRef.current = getKey(items[0]);
      setIsSpinning(false);
      return;
    }

    const candidates = items.filter(
      (item) => getKey(item) !== prevWinnerKeyRef.current,
    );
    const chosen =
      candidates[Math.floor(Math.random() * candidates.length)] || items[0];

    const { strip, targetIndex } = buildReel(items, chosen);

    setAnimateTransition(false);
    setReelItems(strip);
    setOffsetY(0);
    setIsSpinning(true);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimateTransition(true);
        setOffsetY(targetIndex * ROW_HEIGHT);
      });
    });

    timerRef.current = setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosen);
      prevWinnerKeyRef.current = getKey(chosen);
      timerRef.current = null;
    }, 3850);
  }, []);

  const handlePullLever = () => {
    if (isSpinning || fetching || pool.length < 2) return;
    setLeverPulled(true);
    if (leverTimerRef.current) clearTimeout(leverTimerRef.current);

    // Start reel right as the lever bottoms out, then spring it back up
    setTimeout(() => {
      startSlotSpin(pool);
    }, 180);

    leverTimerRef.current = setTimeout(() => {
      setLeverPulled(false);
      leverTimerRef.current = null;
    }, 420);
  };

  const fetchAndSpin = async (type, genreId) => {
    setFetching(true);
    setError("");
    setWinner(null);
    setStep("slot");

    try {
      const res = await axios.get("/api/roulette", {
        params: {
          type,
          ...(genreId ? { genre: genreId } : {}),
        },
      });
      const items = res.data.items || [];
      if (!items.length) {
        setPool([]);
        setReelItems([]);
        setError("No titles matched that combo. Try another genre or format.");
        return;
      }
      setPool(items);
      setLeverPulled(true);
      startSlotSpin(items);
      if (leverTimerRef.current) clearTimeout(leverTimerRef.current);
      leverTimerRef.current = setTimeout(() => {
        setLeverPulled(false);
        leverTimerRef.current = null;
      }, 420);
    } catch {
      setPool([]);
      setReelItems([]);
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

  const isTV = winner?.mediaType === "tv";
  const detailHref = winner
    ? isTV
      ? `/tv/${winner.imdbID}`
      : `/movie/${winner.imdbID}`
    : "/";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full rounded-md bg-neutral-950 border overflow-hidden shadow-2xl transition-all duration-300 ${
          step === "slot" ? "max-w-2xl" : "max-w-lg"
        } ${
          step === "slot" && winner && !isSpinning
            ? "border-yellow-400 shadow-[0_0_36px_rgba(250,204,21,0.22)]"
            : "border-amber-200/40"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 bg-purple-950 border-b border-amber-200/25 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
            {step === "type" && "Step 1 of 2 · Choose Format"}
            {step === "genre" && `Step 2 of 2 · ${typeLabel} Genre`}
            {step === "slot" &&
              (fetching
                ? "Digging through TMDB..."
                : isSpinning
                  ? "Rolling..."
                  : `${typeLabel} · ${genreLabel}`)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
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
                  Select a genre and pull the lever to roll a random title.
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

        {/* Step 3: Bigger Single-Window Slot Machine + Pull Lever */}
        {step === "slot" && (
          <div className="p-6 sm:p-7 space-y-5">
            {fetching ? (
              <div className="py-24 text-center space-y-3">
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
                <div className="flex items-center justify-between">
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

                {/* Slot Window + Attached Mechanical Lever */}
                <div className="flex items-center gap-4 sm:gap-5">
                  <div className="relative flex-1 min-w-0">
                    {/* Side Marker Triangles */}
                    <div
                      aria-hidden="true"
                      className="absolute -left-2.5 top-1/2 -translate-y-1/2 z-20 w-0 h-0 border-t-[9px] border-t-transparent border-b-[9px] border-b-transparent border-l-[14px] border-l-yellow-400 drop-shadow"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -right-2.5 top-1/2 -translate-y-1/2 z-20 w-0 h-0 border-t-[9px] border-t-transparent border-b-[9px] border-b-transparent border-r-[14px] border-r-yellow-400 drop-shadow"
                    />

                    <div
                      className={`relative w-full overflow-hidden rounded-md bg-neutral-900 border-2 transition-colors duration-300 ${
                        winner && !isSpinning
                          ? "border-yellow-400"
                          : "border-amber-200/40"
                      }`}
                      style={{ height: `${ROW_HEIGHT}px` }}
                    >
                      {/* Top & Bottom Inner Shadows */}
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-black/80 to-transparent z-10" />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/80 to-transparent z-10" />

                      {/* Scrolling Reel Strip */}
                      <div
                        className="w-full"
                        style={{
                          transform: `translateY(-${offsetY}px)`,
                          transition: animateTransition
                            ? "transform 3.8s cubic-bezier(0.12, 0.85, 0.12, 1)"
                            : "none",
                          willChange: "transform",
                        }}
                      >
                        {reelItems.map((item, idx) => {
                          const posterSrc =
                            item.Poster && item.Poster !== "N/A"
                              ? item.Poster
                              : "/movie_icon.png";
                          const itemIsTV = item.mediaType === "tv";

                          return (
                            <div
                              key={`${getKey(item)}-${idx}`}
                              className="flex items-center gap-5 px-5"
                              style={{ height: `${ROW_HEIGHT}px` }}
                            >
                              <img
                                src={posterSrc}
                                alt={item.Title}
                                className="w-[104px] h-[156px] object-cover rounded-sm border border-neutral-700 bg-black shrink-0 shadow-lg"
                              />
                              <div className="min-w-0 flex-1 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded-sm bg-neutral-950 border border-neutral-700 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                                    {itemIsTV ? "TV Series" : typeLabel}
                                  </span>
                                  {item.imdbRating &&
                                    item.imdbRating !== "N/A" && (
                                      <span className="text-xs font-bold text-yellow-400">
                                        ★ {item.imdbRating}
                                      </span>
                                    )}
                                  {item.Year && item.Year !== "N/A" && (
                                    <span className="text-xs text-neutral-400">
                                      {item.Year}
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-2xl sm:text-3xl font-neue tracking-wider text-white leading-tight line-clamp-2">
                                  {item.Title}
                                </h3>
                                {item.providers?.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {item.providers.slice(0, 3).map((p) => (
                                      <span
                                        key={p}
                                        className="px-2 py-0.5 rounded-sm bg-purple-950/90 border border-amber-200/30 text-[10px] font-bold uppercase tracking-wider text-amber-200"
                                      >
                                        {p}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Animated Pull Lever */}
                  {pool.length > 1 && (
                    <button
                      type="button"
                      onClick={handlePullLever}
                      disabled={isSpinning}
                      aria-label="Pull lever to spin again"
                      title="Pull lever to spin again"
                      className="group relative flex flex-col items-center justify-center shrink-0 w-12 h-[196px] focus:outline-none disabled:cursor-not-allowed"
                    >
                      {/* Mounting Plate */}
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-3.5 h-28 rounded-r-md bg-gradient-to-b from-neutral-600 via-neutral-800 to-neutral-900 border-y border-r border-neutral-600 shadow-inner" />

                      {/* Vertical Track Slot */}
                      <div className="relative w-3 h-36 rounded-full bg-neutral-950 border border-neutral-700 shadow-inner overflow-visible">
                        {/* Metal Arm Stem */}
                        <div
                          className="absolute left-1/2 -translate-x-1/2 bottom-1/2 w-1.5 rounded-full bg-gradient-to-r from-neutral-500 via-neutral-200 to-neutral-500 origin-bottom"
                          style={{
                            height: "74px",
                            transform: `translateX(-50%) scaleY(${leverPulled ? -0.95 : 1})`,
                            transition: leverPulled
                              ? "transform 180ms cubic-bezier(0.4, 0, 1, 1)"
                              : "transform 480ms cubic-bezier(0.22, 1.4, 0.36, 1)",
                          }}
                        />

                        {/* Glossy Ball Knob */}
                        <div
                          className="absolute left-1/2 w-10 h-10 rounded-full bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 border-2 border-yellow-200 shadow-[0_6px_16px_rgba(0,0,0,0.75)] flex items-center justify-center group-hover:brightness-110 group-disabled:opacity-60"
                          style={{
                            top: leverPulled ? "100%" : "0%",
                            transform: "translate(-50%, -50%)",
                            transition: leverPulled
                              ? "top 180ms cubic-bezier(0.4, 0, 1, 1)"
                              : "top 480ms cubic-bezier(0.22, 1.4, 0.36, 1)",
                          }}
                        >
                          <span className="w-2.5 h-2.5 rounded-full bg-white/70 -translate-x-1.5 -translate-y-1.5 blur-[0.5px]" />
                        </div>
                      </div>

                      <span className="absolute -bottom-1 text-[9px] font-bold uppercase tracking-widest text-neutral-400 group-hover:text-yellow-400 transition">
                        {isSpinning ? "Wait" : "Pull"}
                      </span>
                    </button>
                  )}
                </div>

                {/* Action Bar */}
                <div className="pt-1">
                  {winner && !isSpinning ? (
                    <Link
                      href={detailHref}
                      onClick={onClose}
                      className="block w-full text-center px-5 py-3 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-[0.99]"
                    >
                      Open Details &rarr;
                    </Link>
                  ) : (
                    <span className="block w-full text-center px-5 py-3 rounded-sm bg-neutral-900 border border-neutral-800 text-neutral-500 text-xs font-bold uppercase tracking-wider">
                      {isSpinning
                        ? "Rolling…"
                        : "Pull the lever to spin"}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}