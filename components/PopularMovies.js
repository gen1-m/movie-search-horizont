import axios from "axios";
import { useEffect, useRef, useState } from "react";
import MovieCard from "@/components/MovieCard";
import { getFilteredPopular } from "@/components/utils/FavoriteUtils";
import { useFavorites } from "@/context/FavoritesContext";
import { DE_PROVIDERS } from "@/lib/tmdb";
import PickRouletteModal from "@/components/PickRouletteModal";

const MEDIA_TYPES = [
  { label: "All", value: "all" },
  { label: "Movies", value: "movie" },
  { label: "TV Series", value: "tv" },
];

const YEAR_FILTERS = [
  { label: "Any Year", value: "" },
  { label: "2026", value: "2026" },
  { label: "2025", value: "2025" },
  { label: "2024", value: "2024" },
  { label: "2023", value: "2023" },
];

const RUNTIME_FILTERS = [
  { label: "Any Length", value: "" },
  { label: "≤ 100 min", value: "100" },
  { label: "≤ 120 min", value: "120" },
  { label: "≤ 150 min", value: "150" },
];

const VIBE_PRESETS = [
  "Tense 90s neo-noir under 2 hours",
  "Shows like The Big Bang Theory",
  "Cozy feel-good comedy on Netflix",
  "Mind-bending psychological thriller",
];

const VIBE_SESSION_KEY = "horizont_active_vibe";

export default function PopularMovies() {
  const [movies, setMovies] = useState([]);
  const [mediaType, setMediaType] = useState("all");
  const [selectedYear, setSelectedYear] = useState("");
  const [maxRuntime, setMaxRuntime] = useState("");
  const [selectedProviders, setSelectedProviders] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [copied, setCopied] = useState(false);
  const [roulettePick, setRoulettePick] = useState(null);
  const [rouletteSource, setRouletteSource] = useState("Current Feed");
  const [hydrated, setHydrated] = useState(false);
  const skipNextVibeRefetch = useRef(false);

  // Vibe Search state
  const [vibeInput, setVibeInput] = useState("");
  const [activeVibe, setActiveVibe] = useState("");
  const [vibeTags, setVibeTags] = useState([]);

  const { favorites, addFavorite, removeFavorite, shortlistCode } =
    useFavorites();

  const clearVibeMode = () => {
    setVibeInput("");
    setActiveVibe("");
    setVibeTags([]);
    try {
      window.sessionStorage.removeItem(VIBE_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  /* Hydrate active Vibe Search + stacked filters on mount */
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(VIBE_SESSION_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.prompt && Array.isArray(saved.movies)) {
          skipNextVibeRefetch.current = true;
          setVibeInput(saved.prompt);
          setActiveVibe(saved.prompt);
          setVibeTags(saved.tags || []);
          setMovies(saved.movies);
          setMediaType(
            ["all", "movie", "tv"].includes(saved.mediaType)
              ? saved.mediaType
              : "all",
          );
          setSelectedYear(saved.year || "");
          setMaxRuntime(saved.maxRuntime || "");
          setSelectedProviders(
            Array.isArray(saved.providers) ? saved.providers : [],
          );
          setHasMore(false);
          setLoading(false);
          setHydrated(true);
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, []);

  const toggleProvider = (id) => {
    setSelectedProviders((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const handleYearSelect = (value) => {
    setSelectedYear(value);
  };

  const handleRuntimeSelect = (value) => {
    setMaxRuntime(value);
  };

  const resetConstraints = () => {
    setMediaType("all");
    setSelectedYear("");
    setMaxRuntime("");
    setSelectedProviders([]);
    clearVibeMode();
  };

  const hasActiveConstraints = Boolean(
    mediaType !== "all" ||
      selectedYear ||
      maxRuntime ||
      selectedProviders.length > 0 ||
      activeVibe,
  );

  const runVibeSearch = async (promptText, overrides = {}) => {
    const trimmed = promptText.trim();
    if (!trimmed) {
      clearVibeMode();
      return;
    }

    const type = overrides.mediaType ?? mediaType;
    const year = overrides.year ?? selectedYear;
    const runtime = overrides.maxRuntime ?? maxRuntime;
    const providers = overrides.providers ?? selectedProviders;

    setLoading(true);
    setActiveVibe(trimmed);
    setVibeInput(trimmed);
    setVibeTags([]);
    setMovies([]);
    setHasMore(false);

    try {
      const res = await axios.get("/api/vibe-search", {
        params: {
          q: trimmed,
          ...(type !== "all" ? { mediaType: type } : {}),
          ...(year ? { year } : {}),
          ...(runtime ? { maxRuntime: runtime } : {}),
          ...(providers.length > 0 ? { providers: providers.join(",") } : {}),
        },
      });
      const matchedMovies = res.data.movies || [];
      const matchedTags = res.data.tags || [];
      setMovies(matchedMovies);
      setVibeTags(matchedTags);

      try {
        window.sessionStorage.setItem(
          VIBE_SESSION_KEY,
          JSON.stringify({
            prompt: trimmed,
            movies: matchedMovies,
            tags: matchedTags,
            mediaType: type,
            year,
            maxRuntime: runtime,
            providers,
          }),
        );
      } catch {
        // Ignore storage errors
      }
    } catch (error) {
      console.error(error);
      setMovies([]);
      setVibeTags([]);
    } finally {
      setLoading(false);
    }
  };

  const handleVibeSubmit = (e) => {
    e.preventDefault();
    runVibeSearch(vibeInput);
  };

  /* Re-run active Vibe Search whenever a manual filter pill or mediaType changes */
  useEffect(() => {
    if (!hydrated || !activeVibe) return;
    if (skipNextVibeRefetch.current) {
      skipNextVibeRefetch.current = false;
      return;
    }
    runVibeSearch(activeVibe);
  }, [mediaType, selectedYear, maxRuntime, selectedProviders]);

  /* Standard discovery feed when no Vibe Search is active */
  useEffect(() => {
    if (!hydrated || activeVibe) return;

    const fetchInitial = async () => {
      setLoading(true);
      setPage(1);
      try {
        const res = await axios.get("/api/list-movie", {
          params: {
            page: 1,
            mediaType,
            ...(selectedYear ? { year: selectedYear } : {}),
            ...(maxRuntime ? { maxRuntime } : {}),
            ...(selectedProviders.length > 0
              ? { providers: selectedProviders.join(",") }
              : {}),
          },
        });
        setMovies(res.data.movies || []);
        setHasMore(Boolean(res.data.hasMore));
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchInitial();
  }, [
    mediaType,
    selectedYear,
    maxRuntime,
    selectedProviders,
    activeVibe,
    hydrated,
  ]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore || activeVibe) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await axios.get("/api/list-movie", {
        params: {
          page: nextPage,
          mediaType,
          ...(selectedYear ? { year: selectedYear } : {}),
          ...(maxRuntime ? { maxRuntime } : {}),
          ...(selectedProviders.length > 0
            ? { providers: selectedProviders.join(",") }
            : {}),
        },
      });
      const incoming = res.data.movies || [];
      setMovies((prev) => {
        const existingKeys = new Set(
          prev.map((m) => `${m.mediaType || "movie"}:${m.imdbID}`),
        );
        return [
          ...prev,
          ...incoming.filter(
            (m) => !existingKeys.has(`${m.mediaType || "movie"}:${m.imdbID}`),
          ),
        ];
      });
      setPage(nextPage);
      setHasMore(Boolean(res.data.hasMore));
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleShareFavorites = async () => {
    const mediaKeys = favorites.map(
      (f) => `${f.mediaType === "tv" ? "tv" : "movie"}:${f.imdbID}`,
    );
    let shareUrl = `${window.location.origin}/list?m=${favorites.map((f) => f.imdbID).join(",")}`;

    try {
      const savedCode =
        window.localStorage.getItem("horizont_shortlist_code") || shortlistCode;
      const res = await axios.post("/api/shortlist", {
        existingCode: savedCode || undefined,
        movieIds: mediaKeys,
      });
      const code = res.data.code;
      window.localStorage.setItem("horizont_shortlist_code", code);
      shareUrl = `${window.location.origin}/share/${code}`;
    } catch {
      const ids = favorites.map((f) => f.imdbID).join(",");
      shareUrl = `${window.location.origin}/list?m=${ids}`;
    }

    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const filteredMovies = getFilteredPopular(movies, favorites);

  const spinPick = (pool, label) => {
    if (!pool.length) return;
    if (pool.length === 1) {
      setRoulettePick(pool[0]);
      setRouletteSource(label);
      return;
    }
    const currentKey = roulettePick
      ? `${roulettePick.mediaType || "movie"}:${roulettePick.imdbID}`
      : null;
    const candidates = pool.filter(
      (item) => `${item.mediaType || "movie"}:${item.imdbID}` !== currentKey,
    );
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setRoulettePick(chosen);
    setRouletteSource(label);
  };

  return (
    <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-neutral-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Tonight&apos;s Shortlist · Germany (DE)
          </span>
          <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white mt-0.5">
            {activeVibe
              ? "Vibe Match"
              : hasActiveConstraints
                ? "Filtered Picks"
                : "Trending This Week"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          {/* Media Type Toggle */}
          <div className="inline-flex rounded-md bg-neutral-900 border border-neutral-800 p-0.5">
            {MEDIA_TYPES.map((t) => {
              const active = mediaType === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setMediaType(t.value)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider transition ${
                    active
                      ? "bg-yellow-400 text-neutral-950"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {filteredMovies.length > 0 && (
            <button
              type="button"
              onClick={() => spinPick(filteredMovies, "Current Feed")}
              className="px-3.5 py-1.5 rounded-md bg-purple-950 border border-amber-200/40 text-xs font-bold uppercase tracking-wider text-yellow-400 hover:border-yellow-400 transition active:scale-95"
            >
              Pick for Me
            </button>
          )}

          {hasActiveConstraints && (
            <button
              type="button"
              onClick={resetConstraints}
              className="px-3.5 py-1.5 rounded-md bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-amber-200 hover:border-yellow-400 hover:text-yellow-400 transition"
            >
              Reset All &times;
            </button>
          )}
        </div>
      </div>

      {/* Natural-Language Vibe Search + Constraint Filter Bar */}
      <div className="mb-8 p-4 rounded-md bg-neutral-900 border border-neutral-800 space-y-4">
        {/* Vibe Search Input */}
        <form onSubmit={handleVibeSubmit} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="vibe-search-input"
              className="text-[11px] font-bold uppercase tracking-widest text-amber-200"
            >
              Describe a Vibe or Mood
            </label>
            {activeVibe && (
              <button
                type="button"
                onClick={clearVibeMode}
                className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 hover:text-yellow-400 transition"
              >
                Clear Vibe &times;
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="vibe-search-input"
              type="text"
              value={vibeInput}
              onChange={(e) => setVibeInput(e.target.value)}
              placeholder='e.g. "shows like The Big Bang Theory" or "tense 90s neo-noir on Netflix"'
              className="flex-1 px-3.5 py-2 rounded-sm bg-neutral-950 border border-neutral-700 text-sm text-white placeholder-neutral-500 focus:border-yellow-400 focus:outline-none transition"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 disabled:opacity-50 transition active:scale-95 shrink-0"
            >
              {loading && activeVibe ? "Matching..." : "Match Vibe"}
            </button>
          </div>

          {/* Quick Vibe Presets or Interpreted Tags */}
          {activeVibe && vibeTags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mr-1">
                Interpreted:
              </span>
              {vibeTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-sm bg-purple-950 border border-amber-200/40 text-[11px] font-bold text-amber-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-neutral-500 mr-1">Try:</span>
              {VIBE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => runVibeSearch(preset)}
                  className="px-2.5 py-1 rounded-sm bg-neutral-950 border border-neutral-800 text-[11px] text-neutral-300 hover:border-amber-200/50 hover:text-amber-200 transition"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
        </form>

        <div className="border-t border-neutral-800 pt-4 flex flex-wrap items-center justify-between gap-4">
          {/* Streaming Providers (DE) */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Streaming in Germany
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DE_PROVIDERS.map((p) => {
                const active = selectedProviders.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProvider(p.id)}
                    className={`px-3 py-1.5 rounded-sm text-xs font-bold border transition ${
                      active
                        ? "bg-purple-950 border-yellow-400 text-yellow-400"
                        : "bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-200/50 hover:text-white"
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hard Runtime Ceiling */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Runtime Ceiling
            </span>
            <div className="flex flex-wrap gap-1.5">
              {RUNTIME_FILTERS.map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => handleRuntimeSelect(r.value)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-bold border transition ${
                    maxRuntime === r.value
                      ? "bg-yellow-400 border-yellow-400 text-neutral-950"
                      : "bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-200/50 hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Release Year */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-widest text-neutral-400">
              Release Year
            </span>
            <div className="flex flex-wrap gap-1.5">
              {YEAR_FILTERS.map((y) => (
                <button
                  key={y.label}
                  type="button"
                  onClick={() => handleYearSelect(y.value)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-bold border transition ${
                    selectedYear === y.value
                      ? "bg-yellow-400 border-yellow-400 text-neutral-950"
                      : "bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-200/50 hover:text-white"
                  }`}
                >
                  {y.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Movie / TV Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-md overflow-hidden bg-neutral-900 border border-neutral-800 animate-pulse"
            >
              <div className="aspect-[2/3] bg-neutral-800 border-b border-neutral-800" />
              <div className="p-3.5 space-y-2">
                <div className="h-3.5 bg-neutral-800 rounded-sm w-4/5" />
                <div className="h-3 bg-neutral-800 rounded-sm w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredMovies.length === 0 ? (
        <div className="text-center py-16 rounded-md bg-neutral-900 border border-neutral-800">
          <p className="text-white font-semibold">
            {activeVibe
              ? `No unwatched titles matched "${activeVibe}".`
              : "No unwatched titles matched all of those constraints."}
          </p>
          <p className="text-neutral-400 text-sm mt-1">
            {activeVibe
              ? "Try a broader mood description or click Reset All."
              : "Try switching the media toggle, raising the runtime limit, or selecting another streaming service."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {filteredMovies.map((movie) => (
              <MovieCard
                key={`${movie.mediaType || "movie"}:${movie.imdbID}`}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite={false}
              />
            ))}
          </div>

          {hasMore && !activeVibe && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-md bg-neutral-900 border border-amber-200/40 text-amber-200 text-sm font-bold tracking-wider uppercase hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-50 transition active:scale-95"
              >
                {loadingMore ? "Loading..." : "Load More"}
              </button>
            </div>
          )}
        </>
      )}

      {/* Favorites Shelf + Stateless Shareable URL */}
      {favorites.length > 0 && (
        <section className="mt-16 pt-10 border-t border-neutral-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
                Saved Shelf (Hidden from Feed Above)
              </span>
              <h2 className="text-3xl sm:text-4xl font-neue tracking-wider text-white">
                Your Favorites ({favorites.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => spinPick(favorites, "Your Favorites")}
                className="px-4 py-2 rounded-md bg-neutral-900 border border-neutral-700 text-amber-200 text-xs font-bold uppercase tracking-wider hover:border-yellow-400 hover:text-yellow-400 transition active:scale-95"
              >
                Spin Favorites
              </button>

              <button
                type="button"
                onClick={handleShareFavorites}
                className="px-4 py-2 rounded-md bg-purple-950 border border-amber-200/40 text-yellow-400 text-xs font-bold uppercase tracking-wider hover:border-yellow-400 transition active:scale-95"
              >
                {copied ? "✓ Link Copied!" : "Share Shortlist Link"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {favorites.map((movie) => (
              <MovieCard
                key={`${movie.mediaType || "movie"}:${movie.imdbID}`}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite
              />
            ))}
          </div>
        </section>
      )}

      <PickRouletteModal
        pick={roulettePick}
        sourceLabel={rouletteSource}
        onClose={() => setRoulettePick(null)}
        onSpinAgain={() =>
          spinPick(
            rouletteSource === "Your Favorites" ? favorites : filteredMovies,
            rouletteSource,
          )
        }
        canSpinAgain={
          (rouletteSource === "Your Favorites"
            ? favorites.length
            : filteredMovies.length) > 1
        }
      />
    </div>
  );
}