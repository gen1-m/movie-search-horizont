import Link from "next/link";

export default function MovieCard({
  movie,
  addFavorite,
  removeFavorite,
  isFavorite,
  subtitle,
}) {
  const posterSrc =
    movie.Poster && movie.Poster !== "N/A" ? movie.Poster : "/movie_icon.png";
  const isTV = movie.mediaType === "tv";
  const detailHref = isTV ? `/tv/${movie.imdbID}` : `/movie/${movie.imdbID}`;

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isFavorite) {
      removeFavorite(movie.imdbID, movie.mediaType);
    } else {
      addFavorite(movie);
    }
  };

  return (
    <article className="group flex flex-col rounded-md overflow-hidden bg-neutral-900 border border-neutral-800 hover:-translate-y-1 hover:border-amber-200/80 transition-all duration-200">
      {/* Matte Full-Bleed Poster Frame */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-black border-b border-amber-200/40">
        <Link href={detailHref} className="block w-full h-full">
          <img
            alt={movie.Title}
            src={posterSrc}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        </Link>

        {/* Rating + Media Type Tags */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
          {movie.imdbRating && movie.imdbRating !== "N/A" && (
            <span className="px-2 py-0.5 rounded-sm bg-black/90 text-yellow-400 text-xs font-bold tracking-wider border border-neutral-700">
              ★ {movie.imdbRating}
            </span>
          )}
          {isTV && (
            <span className="px-1.5 py-0.5 rounded-sm bg-purple-950/95 text-amber-200 text-[10px] font-bold uppercase tracking-wider border border-amber-200/50">
              TV
            </span>
          )}
        </div>

        {/* Favorite Button */}
        {addFavorite && removeFavorite && (
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={
              isFavorite ? "Remove from favorites" : "Add to favorites"
            }
            className={`absolute top-2.5 right-2.5 p-1.5 rounded-sm border transition active:scale-95 ${
              isFavorite
                ? "bg-red-600 border-red-400 text-white"
                : "bg-black/90 border-neutral-700 text-white hover:bg-purple-950 hover:border-amber-200"
            }`}
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill={isFavorite ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
              />
            </svg>
          </button>
        )}

        {/* DE Streaming Availability Badges */}
        {movie.providers?.length > 0 && (
          <>
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />
            <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1 pointer-events-none">
              {movie.providers.map((provider) => (
                <span
                  key={provider}
                  className="px-1.5 py-0.5 rounded-sm bg-purple-950/95 text-amber-200 text-[10px] font-bold uppercase tracking-wider border border-amber-200/30 shadow-sm"
                >
                  {provider}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Crisp Black & White Title Plate */}
      <Link
        href={detailHref}
        className="flex-1 flex flex-col justify-between px-3.5 py-3 bg-neutral-900 text-left"
      >
        <div>
          <h3 className="text-sm font-semibold text-white group-hover:text-amber-200 transition line-clamp-1">
            {movie.Title}
          </h3>
          {subtitle && (
            <p className="mt-1 text-xs text-amber-200/90 line-clamp-1">
              {subtitle}
            </p>
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-xs font-medium tracking-wider uppercase">
          <span className="text-neutral-400">{movie.Year}</span>
          <span className="text-amber-200/80 group-hover:text-yellow-400 group-hover:translate-x-0.5 transition-all">
            Details &rarr;
          </span>
        </div>
      </Link>
    </article>
  );
}
