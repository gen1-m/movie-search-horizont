import axios from "axios";
import { useEffect, useState } from "react";
import MovieCard from "@/components/MovieCard";
import { getFilteredPopular } from "@/components/utils/FavoriteUtils";
import { useFavorites } from "@/context/FavoritesContext";

const YEAR_FILTERS = [
  { label: "Trending", value: "" },
  { label: "2026", value: "2026" },
  { label: "2025", value: "2025" },
  { label: "2024", value: "2024" },
  { label: "2023", value: "2023" },
];

export default function PopularMovies() {
  const [movies, setMovies] = useState([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const { favorites, addFavorite, removeFavorite } = useFavorites();

  useEffect(() => {
    const fetchInitial = async () => {
      setLoading(true);
      setPage(1);
      try {
        const res = await axios.get("/api/list-movie", {
          params: {
            page: 1,
            ...(selectedYear ? { year: selectedYear } : {}),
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
  }, [selectedYear]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await axios.get("/api/list-movie", {
        params: {
          page: nextPage,
          ...(selectedYear ? { year: selectedYear } : {}),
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

  const filteredMovies = getFilteredPopular(movies, favorites);

  return (
    <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-6 mb-8 border-b border-neutral-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Curated Feed
          </span>
          <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white mt-0.5">
            {selectedYear ? `Top Rated · ${selectedYear}` : "Trending This Week"}
          </h1>
        </div>

        <div className="flex flex-wrap justify-center gap-1.5 bg-neutral-900 p-1.5 rounded-md border border-neutral-800">
          {YEAR_FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              onClick={() => setSelectedYear(filter.value)}
              className={`px-3.5 py-1.5 rounded-sm text-sm font-semibold transition ${
                selectedYear === filter.value
                  ? "bg-yellow-400 text-neutral-950"
                  : "text-neutral-300 hover:text-white hover:bg-purple-950"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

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

      {favorites.length > 0 && (
        <section className="mt-16 pt-10 border-t border-neutral-800">
          <div className="mb-6">
            <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Saved Shelf
            </span>
            <h2 className="text-3xl sm:text-4xl font-neue tracking-wider text-white">
              Your Favorites ({favorites.length})
            </h2>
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