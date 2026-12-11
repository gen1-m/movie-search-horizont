import Link from "next/link";

export default function MovieInfoExtended({
  movie,
  addFavorite,
  removeFavorite,
  isFavorite,
}) {
  const posterSrc =
    movie.Poster && movie.Poster !== "N/A" ? movie.Poster : "/movie_icon.png";

  const handleFavoriteClick = () => {
    if (isFavorite) {
      removeFavorite(movie.imdbID);
    } else {
      addFavorite(movie);
    }
  };

  const metadata = [
    { label: "Released", value: movie.Released },
    { label: "Director", value: movie.Director },
    { label: "Writer", value: movie.Writer },
    { label: "Cast", value: movie.Actors },
    { label: "Language", value: movie.Language },
    { label: "Country", value: movie.Country },
  ];

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-300 hover:text-amber-200 transition"
      >
        <span aria-hidden="true">&larr;</span>
        <span>Back to Movies</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 rounded-md bg-neutral-900 border border-neutral-800 p-6 sm:p-10">
        {/* Left Column: Poster, Favorite & Trailer Actions */}
        <div className="lg:col-span-4 flex flex-col items-center">
          <div className="w-full max-w-xs rounded-md bg-black p-1.5 border border-amber-200/70">
            <img
              alt={movie.Title}
              src={posterSrc}
              className="w-full rounded-sm object-cover aspect-[2/3]"
            />
          </div>

          <div className="mt-4 w-full max-w-xs space-y-2.5">
            <button
              type="button"
              onClick={handleFavoriteClick}
              className={`w-full flex items-center justify-center gap-2.5 py-2.5 px-5 rounded-md font-bold text-sm border transition active:scale-95 ${
                isFavorite
                  ? "bg-red-600 border-red-400 text-white hover:bg-red-500"
                  : "bg-white border-white text-neutral-950 hover:bg-amber-200 hover:border-amber-200"
              }`}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill={isFavorite ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                />
              </svg>
              <span>
                {isFavorite ? "Saved in Favorites" : "Add to Favorites"}
              </span>
            </button>

            {movie.trailerUrl && (
              <a
                href={movie.trailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-5 rounded-md font-bold text-sm bg-purple-950 border border-amber-200/40 text-yellow-400 hover:border-yellow-400 hover:bg-purple-900 transition active:scale-95"
              >
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>Watch Trailer</span>
              </a>
            )}
          </div>
        </div>

        {/* Right Column: Title, Tags, Synopsis & Credits */}
        <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {movie.imdbRating && movie.imdbRating !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-extrabold">
                  ★ {movie.imdbRating} / 10 ({movie.imdbVotes} votes)
                </span>
              )}
              {movie.Rated && movie.Rated !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-neutral-950 text-amber-200 border border-amber-200/40 text-xs font-semibold">
                  {movie.Rated}
                </span>
              )}
              {movie.Runtime && movie.Runtime !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-purple-950 text-white border border-purple-800 text-xs font-semibold">
                  {movie.Runtime}
                </span>
              )}
              {movie.Genre && movie.Genre !== "N/A" && (
                <span className="px-2.5 py-1 rounded-sm bg-neutral-950 text-neutral-300 border border-neutral-800 text-xs font-semibold">
                  {movie.Genre}
                </span>
              )}
            </div>

            <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white">
              {movie.Title}
            </h1>

            {movie.Awards && movie.Awards !== "N/A" && (
              <p className="mt-1 text-amber-200 italic text-sm sm:text-base">
                &ldquo;{movie.Awards}&rdquo;
              </p>
            )}

            <div className="mt-6 p-5 rounded-md bg-neutral-950 border border-neutral-800">
              <h2 className="text-xs font-bold uppercase tracking-widest text-amber-200 mb-2">
                Synopsis
              </h2>
              <p className="text-neutral-200 text-base leading-relaxed">
                {movie.Plot}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-800 text-sm">
            {metadata.map((item) => (
              <div key={item.label}>
                <span className="block text-xs font-bold uppercase tracking-wider text-amber-200">
                  {item.label}
                </span>
                <span className="text-white font-medium">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}