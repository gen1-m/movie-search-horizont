import Head from "next/head";
import Link from "next/link";
import axios from "axios";
import MovieCard from "@/components/MovieCard";
import { useFavorites } from "@/context/FavoritesContext";
import { TMDB_BASE, normalizeMovieSummary, fetchDEProviders } from "@/lib/tmdb";

export async function getServerSideProps({ query }) {
  const raw = typeof query.m === "string" ? query.m : "";
  const ids = [
    ...new Set(
      raw
        .split(",")
        .map((id) => id.trim())
        .filter((id) => /^\d+$/.test(id))
    ),
  ].slice(0, 25);

  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey || ids.length === 0) {
    return { props: { movies: [] } };
  }

  const results = await Promise.all(
    ids.map(async (id) => {
      try {
        const [{ data }, providers] = await Promise.all([
          axios.get(`${TMDB_BASE}/movie/${id}`, { params: { api_key: apiKey } }),
          fetchDEProviders(id, apiKey),
        ]);
        return normalizeMovieSummary(data, providers);
      } catch {
        return null;
      }
    })
  );

  return {
    props: {
      movies: results.filter(Boolean),
    },
  };
}

export default function SharedShortlist({ movies }) {
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  const handleSaveAll = () => {
    movies.forEach((movie) => addFavorite(movie));
  };

  return (
    <>
      <Head>
        <title>Shared Movie Shortlist ({movies.length}) | Horizont Movies</title>
      </Head>

      <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-neutral-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Stateless Shortlist
            </span>
            <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white mt-0.5">
              Curated Watchlist ({movies.length})
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {movies.length > 0 && (
              <button
                type="button"
                onClick={handleSaveAll}
                className="px-4 py-2 rounded-md bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
              >
                + Save All to My Favorites
              </button>
            )}
            <Link
              href="/"
              className="px-4 py-2 rounded-md bg-neutral-900 border border-neutral-700 text-neutral-200 text-xs font-bold uppercase tracking-wider hover:border-amber-200 transition"
            >
              Explore More &rarr;
            </Link>
          </div>
        </div>

        {movies.length === 0 ? (
          <div className="text-center py-20 rounded-md bg-neutral-900 border border-neutral-800">
            <p className="text-white text-lg font-semibold">
              This shortlist link is empty or invalid.
            </p>
            <Link
              href="/"
              className="mt-4 inline-block px-5 py-2.5 rounded-md bg-yellow-400 text-neutral-950 font-bold text-sm"
            >
              Browse Movies
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {movies.map((movie) => (
              <MovieCard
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
    </>
  );
}