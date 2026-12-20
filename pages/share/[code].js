import Head from "next/head";
import Link from "next/link";
import axios from "axios";
import MovieCard from "@/components/MovieCard";
import { useFavorites } from "@/context/FavoritesContext";
import {
  TMDB_BASE,
  normalizeMediaSummary,
  fetchDEProviders,
} from "@/lib/tmdb";

function parseShortlistEntry(raw) {
  const str = String(raw || "").trim();
  if (/^tv:\d+$/.test(str)) {
    return { mediaType: "tv", id: str.slice(3) };
  }
  if (/^movie:\d+$/.test(str)) {
    return { mediaType: "movie", id: str.slice(6) };
  }
  if (/^\d+$/.test(str)) {
    return { mediaType: "movie", id: str };
  }
  return null;
}

export async function getServerSideProps({ params }) {
  const code = String(params?.code || "").trim();
  const redisUrl = process.env.KV_REST_API_URL;
  const redisToken = process.env.KV_REST_API_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;

  if (!redisUrl || !redisToken || !apiKey || !/^[a-zA-Z0-9_-]{6}$/.test(code)) {
    return { props: { movies: [], code } };
  }

  try {
    const { data: redisRes } = await axios.post(
      redisUrl,
      ["GET", `shortlist:${code}`],
      { headers: { Authorization: `Bearer ${redisToken}` } },
    );

    const rawIds = redisRes.result ? JSON.parse(redisRes.result) : [];
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return { props: { movies: [], code } };
    }

    const entries = rawIds.map(parseShortlistEntry).filter(Boolean);

    const results = await Promise.all(
      entries.map(async ({ mediaType, id }) => {
        try {
          const [{ data }, providers] = await Promise.all([
            axios.get(`${TMDB_BASE}/${mediaType}/${id}`, {
              params: { api_key: apiKey },
            }),
            fetchDEProviders(id, apiKey, 3, mediaType),
          ]);
          return normalizeMediaSummary(data, providers, mediaType);
        } catch {
          return null;
        }
      }),
    );

    return {
      props: {
        movies: results.filter(Boolean),
        code,
      },
    };
  } catch {
    return { props: { movies: [], code } };
  }
}

export default function SessionShortlistPage({ movies, code }) {
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  const handleSaveAll = () => {
    movies.forEach((movie) => addFavorite(movie));
  };

  return (
    <>
      <Head>
        <title>
          Shortlist #{code} ({movies.length}) | Horizont Movies
        </title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>

      <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-neutral-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Live Session Shortlist &middot; #{code}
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
              This shortlist does not exist or has expired.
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
                key={`${movie.mediaType || "movie"}:${movie.imdbID}`}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite={isFavorite(movie.imdbID, movie.mediaType)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}