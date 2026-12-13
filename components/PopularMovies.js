import axios from "axios";
import { useEffect, useState } from "react";
import MovieCard from "@/components/MovieCard";
import { getFilteredPopular } from "@/components/utils/FavoriteUtils";
import { useFavorites } from "@/context/FavoritesContext";
import { DE_PROVIDERS } from "@/lib/tmdb";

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

export default function PopularMovies() {
  const [movies, setMovies] = useState([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [maxRuntime, setMaxRuntime] = useState("");
  const [selectedProviders, setSelectedProviders] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [copied, setCopied] = useState(false);
  const { favorites, addFavorite, removeFavorite, shortlistCode } =
    useFavorites();

  const toggleProvider = (id) => {
    setSelectedProviders((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const resetConstraints = () => {
    setSelectedYear("");
    setMaxRuntime("");
    setSelectedProviders([]);
  };

  const hasActiveConstraints = Boolean(
    selectedYear || maxRuntime || selectedProviders.length > 0,
  );

  useEffect(() => {
    const fetchInitial = async () => {
      setLoading(true);
      setPage(1);
      try {
        const res = await axios.get("/api/list-movie", {
          params: {
            page: 1,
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
  }, [selectedYear, maxRuntime, selectedProviders]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await axios.get("/api/list-movie", {
        params: {
          page: nextPage,
          ...(selectedYear ? { year: selectedYear } : {}),
          ...(maxRuntime ? { maxRuntime } : {}),
          ...(selectedProviders.length > 0
            ? { providers: selectedProviders.join(",") }
            : {}),
        },
      });
      const incoming = res.data.movies || [];
      setMovies((prev) => {
        const existingIds = new Set(prev.map((m) => m.imdbID));
        return [...prev, ...incoming.filter((m) => !existingIds.has(m.imdbID))];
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
    let shareUrl = `${window.location.origin}/list?m=${favorites.map((f) => f.imdbID).join(",")}`;

    try {
      const savedCode =
        window.localStorage.getItem("horizont_shortlist_code") || shortlistCode;
      const res = await axios.post("/api/shortlist", {
        existingCode: savedCode || undefined,
        movieIds: favorites.map((f) => f.imdbID),
      });
      const code = res.data.code;
      window.localStorage.setItem("horizont_shortlist_code", code);
      shareUrl = `${window.location.origin}/share/${code}`;
    } catch {
      const ids = favorites.map((f) => f.imdbID).join(",");
      await navigator.clipboard.writeText(
        `${window.location.origin}/list?m=${ids}`,
      );
    }

    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const filteredMovies = getFilteredPopular(movies, favorites);

  return (
    <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-neutral-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Tonight&apos;s Shortlist · Germany (DE)
          </span>
          <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white mt-0.5">
            {hasActiveConstraints ? "Filtered Picks" : "Trending This Week"}
          </h1>
        </div>

        {hasActiveConstraints && (
          <button
            type="button"
            onClick={resetConstraints}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-md bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-amber-200 hover:border-yellow-400 hover:text-yellow-400 transition"
          >
            Reset Filters &times;
          </button>
        )}
      </div>

      {/* Constraint-First Filter Bar */}
      <div className="mb-8 p-4 rounded-md bg-neutral-900 border border-neutral-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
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
                  onClick={() => setMaxRuntime(r.value)}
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
                  onClick={() => setSelectedYear(y.value)}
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

      {/* Movie Grid */}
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
            No unwatched movies matched all of those constraints.
          </p>
          <p className="text-neutral-400 text-sm mt-1">
            Try raising the runtime limit or selecting another streaming
            service.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {filteredMovies.map((movie) => (
              <MovieCard
                key={movie.imdbID}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite={false}
              />
            ))}
          </div>

          {hasMore && (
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

            <button
              type="button"
              onClick={handleShareFavorites}
              className="self-start sm:self-auto px-4 py-2 rounded-md bg-purple-950 border border-amber-200/40 text-yellow-400 text-xs font-bold uppercase tracking-wider hover:border-yellow-400 transition active:scale-95"
            >
              {copied ? "✓ Link Copied!" : "Share Shortlist Link"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {favorites.map((movie) => (
              <MovieCard
                key={movie.imdbID}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
