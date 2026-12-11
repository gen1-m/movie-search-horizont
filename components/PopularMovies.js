import axios from "axios";
import { useEffect, useState } from "react";
import MovieCard from "@/components/MovieCard";
import { getFilteredPopular } from "@/components/utils/FavoriteUtils";
import { useFavorites } from "@/context/FavoritesContext";

const YEAR_FILTERS = [
  { label: "Trending This Week", value: "" },
  { label: "Top 2026", value: "2026" },
  { label: "Top 2025", value: "2025" },
  { label: "Top 2024", value: "2024" },
  { label: "Top 2023", value: "2023" },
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
    <div className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
        <h1 className="text-3xl sm:text-4xl text-yellow-500 font-semibold">
          {selectedYear ? `Top Rated in ${selectedYear}` : "Trending Movies"}
        </h1>

        <div className="flex flex-wrap justify-center gap-2">
          {YEAR_FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              onClick={() => setSelectedYear(filter.value)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition ${
                selectedYear === filter.value
                  ? "bg-yellow-500 text-gray-950"
                  : "bg-gray-800 text-gray-300 hover:bg-gray-700"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-center text-gray-400">Loading movies...</p>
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
        <section className="mt-12">
          <h2 className="mb-6 text-3xl sm:text-4xl text-yellow-500 text-center font-semibold">
            Favorites
          </h2>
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