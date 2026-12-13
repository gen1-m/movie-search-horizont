import { useEffect, useState } from "react";
import Link from "next/link";
import { useFavorites } from "@/context/FavoritesContext";

function extractYouTubeId(url) {
  if (!url) return null;
  const match = url.match(/[?&]v=([^&]+)/);
  return match ? match[1] : null;
}

export default function MovieInfoExtended({ movie }) {
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();
  const [trailerOpen, setTrailerOpen] = useState(false);

  const saved = isFavorite(movie.imdbID);
  const trailerId = extractYouTubeId(movie.trailerUrl);
  const posterSrc =
    movie.Poster && movie.Poster !== "N/A" ? movie.Poster : "/movie_icon.png";

  useEffect(() => {
    if (!trailerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setTrailerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [trailerOpen]);

  const metaItems = [
    { label: "Director", value: movie.Director },
    { label: "Writers", value: movie.Writer },
    { label: "Cast", value: movie.Actors },
    { label: "Released", value: movie.Released },
    { label: "Language", value: movie.Language },
    { label: "Country", value: movie.Country },
  ].filter((item) => item.value && item.value !== "N/A");

  return (
    <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-200 hover:text-yellow-400 transition"
        >
          &larr; Back to Discovery
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 rounded-md bg-neutral-900 border border-neutral-800 p-6 sm:p-8">
        {/* Zero-Shift Poster Column */}
        <div className="md:col-span-4">
          <div className="aspect-[2/3] w-full rounded-md overflow-hidden bg-black border border-amber-200/40">
            <img
              src={posterSrc}
              alt={movie.Title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Editorial Typography & Above-the-Fold Streaming */}
        <div className="md:col-span-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            {/* Consensus & Technical Specs Bar */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
              {movie.imdbRating && movie.imdbRating !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-black text-yellow-400 border border-neutral-700">
                  ★ {movie.imdbRating} / 10
                  {movie.imdbVotes && movie.imdbVotes !== "0"
                    ? ` (${movie.imdbVotes})`
                    : ""}
                </span>
              )}
              {movie.Year && movie.Year !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-neutral-950 text-neutral-200 border border-neutral-800">
                  {movie.Year}
                </span>
              )}
              {movie.Runtime && movie.Runtime !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-neutral-950 text-neutral-200 border border-neutral-800">
                  {movie.Runtime}
                </span>
              )}
              {movie.Rated && movie.Rated !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-neutral-950 text-amber-200 border border-neutral-800">
                  {movie.Rated}
                </span>
              )}
            </div>

            {/* Title & Tagline */}
            <div>
              <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white leading-none">
                {movie.Title}
              </h1>
              {movie.Awards && movie.Awards !== "N/A" && (
                <p className="mt-2 text-sm italic text-amber-200/90">
                  &ldquo;{movie.Awards}&rdquo;
                </p>
              )}
            </div>

            {/* Genre Tags */}
            {movie.Genre && movie.Genre !== "N/A" && (
              <div className="flex flex-wrap gap-1.5">
                {movie.Genre.split(", ").map((genre) => (
                  <span
                    key={genre}
                    className="px-2.5 py-0.5 rounded-sm bg-neutral-950 border border-neutral-800 text-xs font-medium text-neutral-300"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}

            {/* Above-the-Fold DE Streaming Availability */}
            <div className="p-3.5 rounded-sm bg-neutral-950 border border-neutral-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                Where to Stream (DE)
              </span>
              {movie.providers?.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {movie.providers.map((provider) => (
                    <span
                      key={provider}
                      className="px-2.5 py-1 rounded-sm bg-purple-950 border border-amber-200/40 text-xs font-bold uppercase tracking-wider text-amber-200"
                    >
                      {provider}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-neutral-500">
                  Not currently included with flatrate subscriptions in Germany
                </span>
              )}
            </div>

            {/* Synopsis */}
            <p className="text-neutral-200 text-sm sm:text-base leading-relaxed">
              {movie.Plot}
            </p>

            {/* Credits Grid */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 pt-4 border-t border-neutral-800">
              {metaItems.map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                    {item.label}
                  </dt>
                  <dd className="text-sm text-white mt-0.5">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-neutral-800">
            {trailerId && (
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
              onClick={() =>
                saved ? removeFavorite(movie.imdbID) : addFavorite(movie)
              }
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

      {/* Inline Trailer Modal */}
      {trailerOpen && trailerId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/95 backdrop-blur-md"
          onClick={() => setTrailerOpen(false)}
        >
          <div
            className="relative w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setTrailerOpen(false)}
              aria-label="Close trailer"
              className="absolute -top-9 right-0 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-neutral-400 hover:text-yellow-400 transition"
            >
              <span>Close</span>
              <kbd className="px-1.5 py-0.5 text-[10px] bg-neutral-900 border border-neutral-700 rounded-sm text-neutral-300">
                ESC
              </kbd>
            </button>

            <div className="aspect-video w-full rounded-md overflow-hidden bg-black shadow-2xl ring-1 ring-white/10">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailerId}?autoplay=1&rel=0&modestbranding=1`}
                title={`${movie.Title} Trailer`}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
