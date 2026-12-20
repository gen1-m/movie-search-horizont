import axios from "axios";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const ROW_HEIGHT = 132;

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
  // Fill enough rows for a snappy, high-momentum scroll
  const loops = Math.max(3, Math.ceil(36 / pool.length));
  for (let i = 0; i < loops; i += 1) {
    for (const item of pool) {
      repeated.push(item);
    }
  }
  // Place the winner at the final slot so the reel lands cleanly on it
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
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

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
    stopTimer();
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

    // 1. Snap strip back to top with transition disabled
    setAnimateTransition(false);
    setReelItems(strip);
    setOffsetY(0);
    setIsSpinning(true);

    // 2. Enable transition & scroll to the winner on the next painted frame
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
      startSlotSpin(items);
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
        className={`w-full max-w-lg rounded-md bg-neutral-950 border overflow-hidden shadow-2xl transition-all duration-300 ${
          step === "slot" && winner && !isSpinning
            ? "border-yellow-400 shadow-[0_0_32px_rgba(250,204,21,0.22)]"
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

        {/* Step 3: Single-Window Slot Machine */}
        {step === "slot" && (
          <div className="p-6 space-y-5">
            {fetching ? (
              <div className="py-16 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full border-2 border-neutral-800 border-t-yellow-400 animate-spin" />
                <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  Loading random {typeLabel.toLowerCase()} picks…
                </p>
              </div>
            ) : error ? (
              <div className="py-10 text-center space-y-4">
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

                {/* Slot Window */}
                <div className="relative">
                  {/* Side Marker Triangles */}
                  <div
                    aria-hidden="true"
                    className="absolute -left-2.5 top-1/2 -translate-y-1/2 z-20 w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-l-[12px] border-l-yellow-400 drop-shadow"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute -right-2.5 top-1/2 -translate-y-1/2 z-20 w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-r-[12px] border-r-yellow-400 drop-shadow"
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
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/70 to-transparent z-10" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-black/70 to-transparent z-10" />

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
                            className="flex items-center gap-4 px-4"
                            style={{ height: `${ROW_HEIGHT}px` }}
                          >
                            <img
                              src={posterSrc}
                              alt={item.Title}
                              className="w-[68px] h-[100px] object-cover rounded-sm border border-neutral-700 bg-black shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-1.5 py-0.5 rounded-sm bg-neutral-950 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                                  {itemIsTV ? "TV Series" : typeLabel}
                                </span>
                                {item.imdbRating && item.imdbRating !== "N/A" && (
                                  <span className="text-[11px] font-bold text-yellow-400">
                                    ★ {item.imdbRating}
                                  </span>
                                )}
                                {item.Year && item.Year !== "N/A" && (
                                  <span className="text-[11px] text-neutral-400">
                                    {item.Year}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-xl font-neue tracking-wider text-white leading-tight truncate">
                                {item.Title}
                              </h3>
                              {item.providers?.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {item.providers.slice(0, 3).map((p) => (
                                    <span
                                      key={p}
                                      className="px-1.5 py-0.5 rounded-sm bg-purple-950/90 border border-amber-200/30 text-[9px] font-bold uppercase tracking-wider text-amber-200"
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

                {/* Action Bar */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  {winner && !isSpinning ? (
                    <Link
                      href={detailHref}
                      onClick={onClose}
                      className="flex-1 text-center px-4 py-2.5 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
                    >
                      Open Details &rarr;
                    </Link>
                  ) : (
                    <span className="flex-1 text-center px-4 py-2.5 rounded-sm bg-neutral-900 border border-neutral-800 text-neutral-500 text-xs font-bold uppercase tracking-wider">
                      {isSpinning ? "Rolling…" : "Ready"}
                    </span>
                  )}

                  {pool.length > 1 && (
                    <button
                      type="button"
                      disabled={isSpinning}
                      onClick={() => startSlotSpin(pool)}
                      className="px-5 py-2.5 rounded-sm bg-purple-950 border border-amber-200/40 text-xs font-bold uppercase tracking-wider text-amber-200 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-50 transition active:scale-95 shrink-0"
                    >
                      {isSpinning ? "Spinning..." : "Spin Again"}
                    </button>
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