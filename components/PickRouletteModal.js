import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const getKey = (item) => `${item?.mediaType || "movie"}:${item?.imdbID}`;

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

export default function PickRouletteModal({
  isOpen,
  feedPool = [],
  favoritesPool = [],
  onClose,
}) {
  const [source, setSource] = useState("mixed");
  const [displayItem, setDisplayItem] = useState(null);
  const [winner, setWinner] = useState(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [justLanded, setJustLanded] = useState(false);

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

  const runSpin = useCallback(
    (pool) => {
      stopTimer();
      if (!pool.length) {
        setDisplayItem(null);
        setWinner(null);
        setIsSpinning(false);
        return;
      }

      if (pool.length === 1) {
        setDisplayItem(pool[0]);
        setWinner(pool[0]);
        prevWinnerKeyRef.current = getKey(pool[0]);
        setIsSpinning(false);
        setJustLanded(true);
        return;
      }

      const candidates = pool.filter(
        (item) => getKey(item) !== prevWinnerKeyRef.current,
      );
      const finalPick =
        candidates[Math.floor(Math.random() * candidates.length)] || pool[0];

      setIsSpinning(true);
      setJustLanded(false);
      setWinner(null);

      // Build a ~22-step sequence that decelerates smoothly onto finalPick
      const totalSteps = 22;
      let step = 0;

      const tick = () => {
        step += 1;

        if (step >= totalSteps) {
          setDisplayItem(finalPick);
          setWinner(finalPick);
          prevWinnerKeyRef.current = getKey(finalPick);
          setIsSpinning(false);
          setJustLanded(true);
          timerRef.current = null;
          return;
        }

        const randomItem = pool[Math.floor(Math.random() * pool.length)];
        setDisplayItem(randomItem);

        // Ease out: starts snappy (~45ms), slows down toward ~320ms
        const progress = step / totalSteps;
        const delay = Math.round(45 + Math.pow(progress, 2.4) * 280);
        timerRef.current = setTimeout(tick, delay);
      };

      tick();
    },
    [],
  );

  useEffect(() => {
    if (!isOpen) {
      stopTimer();
      setIsSpinning(false);
      setJustLanded(false);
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
    runSpin(initialPool);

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

  const current = displayItem;
  const isTV = current?.mediaType === "tv";
  const detailHref = current
    ? isTV
      ? `/tv/${current.imdbID}`
      : `/movie/${current.imdbID}`
    : "/";
  const posterSrc =
    current?.Poster && current.Poster !== "N/A"
      ? current.Poster
      : "/movie_icon.png";
  const isFromFavorites = current ? favKeys.has(getKey(current)) : false;

  const handleSourceChange = (nextSource) => {
    if (nextSource === source || isSpinning) return;
    setSource(nextSource);
    const nextPool =
      nextSource === "feed"
        ? dedupePool(feedPool)
        : nextSource === "favorites"
          ? dedupePool(favoritesPool)
          : mixedPool;
    runSpin(nextPool);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-md bg-neutral-950 border overflow-hidden shadow-2xl transition-all duration-300 ${
          justLanded
            ? "border-yellow-400 shadow-[0_0_32px_rgba(250,204,21,0.22)]"
            : "border-amber-200/40"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3 bg-purple-950 border-b border-amber-200/25 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
            {isSpinning ? "Spinning..." : "Tonight's Pick"}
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

        {/* Source Selector (only when both pools have items) */}
        {favoritesPool.length > 0 && feedPool.length > 0 && (
          <div className="px-5 pt-4 flex items-center gap-1.5">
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
        )}

        {/* Reel Card */}
        {!current ? (
          <div className="p-8 text-center text-sm text-neutral-400">
            No titles available to spin.
          </div>
        ) : (
          <div className="p-5 flex gap-4">
            <div
              className={`relative w-28 shrink-0 aspect-[2/3] rounded-sm overflow-hidden bg-black border transition-all duration-200 ${
                isSpinning
                  ? "border-amber-200/30 scale-[0.98]"
                  : "border-yellow-400/70 scale-100"
              }`}
            >
              <img
                src={posterSrc}
                alt={current.Title}
                className={`w-full h-full object-cover transition-all duration-100 ${
                  isSpinning ? "blur-[1.5px] opacity-85" : "blur-0 opacity-100"
                }`}
              />
            </div>

            <div className="flex flex-col justify-between min-w-0 flex-1">
              <div
                className={`space-y-2 transition-opacity duration-100 ${
                  isSpinning ? "opacity-75" : "opacity-100"
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                    {isTV ? "TV Series" : "Movie"}
                  </span>
                  {isFromFavorites && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-red-950/90 border border-red-400/40 text-[10px] font-bold uppercase tracking-wider text-red-300">
                      ♥ Fav
                    </span>
                  )}
                  {current.imdbRating && current.imdbRating !== "N/A" && (
                    <span className="px-1.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold text-yellow-400">
                      ★ {current.imdbRating}
                    </span>
                  )}
                  {current.Year && current.Year !== "N/A" && (
                    <span className="text-[11px] font-bold text-neutral-400">
                      {current.Year}
                    </span>
                  )}
                </div>

                <h3 className="text-xl font-neue tracking-wider text-white leading-tight line-clamp-2">
                  {current.Title}
                </h3>

                {current.providers?.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {current.providers.map((provider) => (
                      <span
                        key={provider}
                        className="px-1.5 py-0.5 rounded-sm bg-purple-950/90 border border-amber-200/30 text-[10px] font-bold uppercase tracking-wider text-amber-200"
                      >
                        {provider}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-4">
                {winner && !isSpinning ? (
                  <Link
                    href={detailHref}
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
                  >
                    Open Details &rarr;
                  </Link>
                ) : (
                  <span className="px-3.5 py-2 rounded-sm bg-neutral-900 border border-neutral-800 text-neutral-500 text-xs font-bold uppercase tracking-wider">
                    Picking...
                  </span>
                )}
                {activePool.length > 1 && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={() => runSpin(activePool)}
                    className="px-3.5 py-2 rounded-sm bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-neutral-200 hover:border-amber-200/60 hover:text-amber-200 disabled:opacity-50 transition active:scale-95"
                  >
                    {isSpinning ? "Spinning..." : "Spin Again"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}