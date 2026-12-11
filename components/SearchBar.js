import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import SearchMovieCard from "@/components/SearchMovieCard";
import { useFavorites } from "@/context/FavoritesContext";

export default function SearchBar() {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const [result, setResult] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  async function onSubmit(e) {
    e.preventDefault();
    const query = searchValue.trim();
    if (!query || isSearching) return;

    setIsSearching(true);
    try {
      const res = await axios.get("/api/list-movie", {
        params: { search: query },
      });
      setResult(res.data.movies || []);
      setIsOverlayOpen(true);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSearching(false);
    }
  }

  useEffect(() => {
    const handleRouteChange = () => setIsOverlayOpen(false);
    router.events.on("routeChangeStart", handleRouteChange);
    return () => router.events.off("routeChangeStart", handleRouteChange);
  }, [router.events]);

  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOverlayOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen]);

  return (
    <div className="w-full sm:w-auto">
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-64">
          <svg
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 104.5 4.5a7.5 7.5 0 0012.15 12.15z"
            />
          </svg>
          <input
            type="text"
            className="w-full rounded-md bg-neutral-950 border border-neutral-700 pl-9 pr-8 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-yellow-400 transition"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search movies..."
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => setSearchValue("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white transition"
            >
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={isSearching}
          className="bg-yellow-400 text-neutral-950 font-bold text-sm rounded-md px-4 py-2 hover:bg-amber-200 disabled:opacity-60 active:scale-95 transition"
        >
          {isSearching ? "Searching..." : "Search"}
        </button>
      </form>

      {isOverlayOpen && (
        <div className="overlay p-6 sm:p-10">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between gap-4 pb-6 mb-8 border-b border-neutral-800">
              <div>
                <p className="text-xs uppercase tracking-widest text-amber-200 font-semibold">
                  Search Results
                </p>
                <h2 className="text-3xl sm:text-4xl font-neue tracking-wider text-white mt-0.5">
                  &ldquo;{searchValue}&rdquo;
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setIsOverlayOpen(false)}
                aria-label="Close search results"
                className="flex items-center gap-2 rounded-md bg-white text-neutral-950 font-bold text-xs tracking-wider px-3.5 py-2 hover:bg-amber-200 transition"
              >
                <span>ESC</span>
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {result.length === 0 ? (
              <div className="text-center py-20 bg-neutral-900 rounded-md border border-neutral-800">
                <p className="text-white text-lg font-medium">
                  No movies found matching &ldquo;{searchValue}&rdquo;.
                </p>
                <p className="text-neutral-400 text-sm mt-1">
                  Try another title or check your spelling.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                {result.map((movie) => (
                  <SearchMovieCard
                    key={movie.imdbID}
                    movie={movie}
                    addFavorite={addFavorite}
                    removeFavorite={removeFavorite}
                    isFavorite={isFavorite(movie.imdbID)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}