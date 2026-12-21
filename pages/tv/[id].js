import axios from "axios";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import MovieCard from "@/components/MovieCard";
import TrailerModal from "@/components/TrailerModal";
import { useFavorites } from "@/context/FavoritesContext";
import DetailSkeleton from "@/components/DetailSkeleton";

export default function TVDetail() {
  const router = useRouter();
  const { id } = router.query;
  const [show, setShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  useEffect(() => {
    if (!router.isReady || !id) return;

    const fetchData = async () => {
      setLoading(true);
      setTrailerOpen(false);
      try {
        const res = await axios.get("/api/tv-detail", { params: { id } });
        setShow(res.data.show);
      } catch (error) {
        console.error(error);
        setShow(null);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router.isReady, id]);

  const saved = show ? isFavorite(show.imdbID, "tv") : false;

  const handleToggleFavorite = () => {
    if (!show) return;
    if (saved) {
      removeFavorite(show.imdbID, "tv");
    } else {
      addFavorite({
        imdbID: show.imdbID,
        mediaType: "tv",
        Title: show.Title,
        Year: show.Year,
        Poster: show.Poster,
        imdbRating: show.imdbRating,
        providers: show.providers?.slice(0, 3) || [],
      });
    }
  };

  return (
    <>
      <Head>
        <title>
          {show?.Title ? `${show.Title} | Horizont Movies` : "Horizont Movies"}
        </title>
      </Head>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        {loading && <DetailSkeleton />}
        {!loading && !show && (
          <p className="text-center text-red-400">TV show not found.</p>
        )}

        {!loading && show && (
          <div className="space-y-12">
            <div className="mb-2">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-200 hover:text-yellow-400 transition"
              >
                &larr; Back to Discovery
              </Link>
            </div>

            {/* Hero Section */}
            <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-8 items-start">
              <div className="rounded-md overflow-hidden bg-black border border-amber-200/40">
                <img
                  src={show.Poster !== "N/A" ? show.Poster : "/movie_icon.png"}
                  alt={show.Title}
                  className="w-full h-auto object-cover"
                />
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-sm bg-purple-950 border border-amber-200/50 text-amber-200 text-xs font-bold uppercase tracking-wider">
                    TV Series
                  </span>
                  {show.imdbRating !== "N/A" && (
                    <span className="px-2 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-yellow-400 text-xs font-bold">
                      ★ {show.imdbRating}
                    </span>
                  )}
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    {show.Year}
                  </span>
                  {show.Seasons && (
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      · {show.Seasons} Season{show.Seasons === 1 ? "" : "s"}
                    </span>
                  )}
                  {show.Episodes && (
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      · {show.Episodes} Episodes
                    </span>
                  )}
                  {show.EpisodeRuntime && (
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      · ~{show.EpisodeRuntime}m/ep
                    </span>
                  )}
                </div>

                <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white">
                  {show.Title}
                </h1>

                {show.Genres.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {show.Genres.map((genre) => (
                      <span
                        key={genre}
                        className="px-2.5 py-1 rounded-sm bg-neutral-900 border border-neutral-700 text-xs text-neutral-200"
                      >
                        {genre}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-neutral-300 leading-relaxed">{show.Plot}</p>

                {show.Creators.length > 0 && (
                  <div className="text-sm text-neutral-400">
                    <span className="font-bold uppercase tracking-wider text-amber-200 mr-2 text-xs">
                      Created By
                    </span>
                    {show.Creators.map((c, idx) => (
                      <span key={c.id}>
                        <Link
                          href={`/person/${c.id}`}
                          className="text-white hover:text-yellow-400 transition"
                        >
                          {c.name}
                        </Link>
                        {idx < show.Creators.length - 1 ? ", " : ""}
                      </span>
                    ))}
                  </div>
                )}

                {/* DE Streaming Providers */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    Streaming in Germany (DE)
                  </span>
                  {show.providers.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {show.providers.map((p) => (
                        <span
                          key={p}
                          className="px-2.5 py-1 rounded-sm bg-purple-950 border border-amber-200/40 text-amber-200 text-xs font-bold uppercase tracking-wider"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500">
                      No flatrate or free DE stream listed on TMDB.
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-2">
                  {show.TrailerKey && (
                    <button
                      type="button"
                      onClick={() => setTrailerOpen(true)}
                      className="px-5 py-2.5 rounded-md bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
                    >
                      &#9654; Watch Trailer
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    className={`px-5 py-2.5 rounded-md text-xs font-bold uppercase tracking-wider border transition active:scale-95 ${
                      saved
                        ? "bg-red-600 border-red-400 text-white"
                        : "bg-purple-950 border-amber-200/40 text-amber-200 hover:border-yellow-400 hover:text-yellow-400"
                    }`}
                  >
                    {saved ? "♥ Saved in Favorites" : "♡ Add to Favorites"}
                  </button>
                </div>
              </div>
            </div>

            {/* Cast */}
            {show.Cast.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-2xl font-neue tracking-wider text-white">
                  Top Cast
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {show.Cast.map((person) => (
                    <Link
                      key={person.id}
                      href={`/person/${person.id}`}
                      className="group flex items-center gap-3 p-2.5 rounded-md bg-neutral-900 border border-neutral-800 hover:border-amber-200/60 transition"
                    >
                      <img
                        src={person.image || "/movie_icon.png"}
                        alt={person.name}
                        className="w-10 h-14 object-cover rounded-sm bg-black shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white group-hover:text-amber-200 truncate">
                          {person.name}
                        </p>
                        <p className="text-[11px] text-neutral-400 truncate">
                          {person.character}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* More Like This */}
            {show.similar.length > 0 && (
              <section className="space-y-4 pt-6 border-t border-neutral-800">
                <h2 className="text-2xl font-neue tracking-wider text-white">
                  More Like This
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                  {show.similar.map((item) => (
                    <MovieCard
                      key={`${item.mediaType || "tv"}:${item.imdbID}`}
                      movie={item}
                      addFavorite={addFavorite}
                      removeFavorite={removeFavorite}
                      isFavorite={isFavorite(item.imdbID, item.mediaType || "tv")}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Custom Chromeless Trailer Modal */}
        {trailerOpen && show?.TrailerKey && (
          <TrailerModal
            trailerId={show.TrailerKey}
            title={show.Title}
            onClose={() => setTrailerOpen(false)}
          />
        )}
      </div>
    </>
  );
}