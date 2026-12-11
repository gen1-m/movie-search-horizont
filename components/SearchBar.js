import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import Image from "next/image";
import SearchMovieCard from "@/components/SearchMovieCard";
import { useFavorites } from "@/context/FavoritesContext";

export default function SearchBar() {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState("");
  const [result, setResult] = useState([]);
  const [isOverlayOpen, setIsOverlayOpen] = useState(false);
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  async function onSubmit(e) {
    e.preventDefault();
    const query = searchValue.trim();
    if (!query) return;

    try {
      const res = await axios.get("/api/list-movie", {
        params: { search: query },
      });
      setResult(res.data.movies || []);
      setIsOverlayOpen(true);
    } catch (error) {
      console.error(error);
    }
  }

  /* Close overlay automatically when navigating to a movie detail page */
  useEffect(() => {
    const handleRouteChange = () => setIsOverlayOpen(false);
    router.events.on("routeChangeStart", handleRouteChange);
    return () => router.events.off("routeChangeStart", handleRouteChange);
  }, [router.events]);

  /* Close overlay on Escape key */
  useEffect(() => {
    if (!isOverlayOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOverlayOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayOpen]);

  return (
    <div>
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <input
          type="text"
          className="rounded-md px-3 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-yellow-400"
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
          placeholder="Type the movie title..."
        />
        <button
          type="submit"
          className="bg-yellow-400 text-black font-semibold text-sm rounded-md px-3 py-1.5 hover:bg-amber-600 hover:text-white transition"
        >
          Search
        </button>
      </form>

      {isOverlayOpen && (
        <div className="overlay p-6 sm:p-10">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-semibold text-yellow-500">
                Results for &ldquo;{searchValue}&rdquo;
              </h2>
              <button
                type="button"
                className="rounded-lg p-1 bg-white hover:bg-amber-600 transition"
                onClick={() => setIsOverlayOpen(false)}
                aria-label="Close search results"
              >
                <Image
                  src="https://img.icons8.com/?size=512&id=Hkynd8dUqzkE&format=png"
                  alt="Close"
                  width={36}
                  height={36}
                />
              </button>
            </div>

            {result.length === 0 ? (
              <p className="text-center text-gray-300 text-lg mt-16">
                No movies found.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                {result.map((movie) => (
                  <SearchMovieCard
                    key={movie.imdbID}
                    movie={movie}
                    addFavorite={addFavorite}
                    removeFavorite={removeFavorite}
                    isFavorite={isFavorite(movie.imdbID)}
                    onSelect={() => setIsOverlayOpen(false)}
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