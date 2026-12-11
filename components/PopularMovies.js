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
  const [loading, setLoading] = useState(true);
  const { favorites, addFavorite, removeFavorite } = useFavorites();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await axios.get("/api/list-movie", {
          params: selectedYear ? { year: selectedYear } : {},
        });
        setMovies(res.data.movies || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [selectedYear]);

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