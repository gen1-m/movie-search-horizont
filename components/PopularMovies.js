import axios from "axios";
import { useEffect, useState } from "react";
import MovieCard from "@/components/MovieCard";
import { getFilteredPopular } from "@/components/utils/FavoriteUtils";
import { useFavorites } from "@/context/FavoritesContext";

export default function PopularMovies() {
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);
  const { favorites, addFavorite, removeFavorite } = useFavorites();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get("/api/list-movie", {
          params: { search: "Popular" },
        });
        setPopular(res.data.movies || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredPopular = getFilteredPopular(popular, favorites);

  return (
    <div className="py-8 px-4 sm:px-6 max-w-7xl mx-auto">
      <h1 className="mb-6 text-3xl sm:text-4xl text-yellow-500 text-center font-semibold">
        Popular
      </h1>

      {loading ? (
        <p className="text-center text-gray-400">Loading movies...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {filteredPopular.map((movie) => (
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