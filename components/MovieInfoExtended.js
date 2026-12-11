import Image from "next/image";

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

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 rounded-xl bg-gray-800/80 p-6 sm:p-10">
      <div className="flex flex-col items-center md:items-start">
        <img
          alt={movie.Title}
          src={posterSrc}
          className="rounded-lg w-full max-w-sm object-cover"
        />

        <button
          type="button"
          onClick={handleFavoriteClick}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`mt-4 p-2 rounded-full transition ${
            isFavorite ? "bg-red-600" : "bg-gray-200 hover:bg-red-600"
          }`}
        >
          <Image
            src="https://img.icons8.com/?size=512&id=O2cHQAU9zMlE&format=png"
            alt=""
            width={40}
            height={40}
          />
        </button>

        <div className="space-y-1.5 text-white text-base sm:text-lg mt-6 w-full">
          <div>
            <span className="font-bold text-violet-400">Title: </span>
            {movie.Title}
          </div>
          <div>
            <span className="font-bold text-violet-400">Released: </span>
            {movie.Released}
          </div>
          <div>
            <span className="font-bold text-violet-400">Rated: </span>
            {movie.Rated}
          </div>
          <div>
            <span className="font-bold text-violet-400">Runtime: </span>
            {movie.Runtime}
          </div>
          <div>
            <span className="font-bold text-violet-400">Genre: </span>
            {movie.Genre}
          </div>
          <div>
            <span className="font-bold text-violet-400">Director: </span>
            {movie.Director}
          </div>
          <div>
            <span className="font-bold text-violet-400">Writer: </span>
            {movie.Writer}
          </div>
          <div>
            <span className="font-bold text-violet-400">Actors: </span>
            {movie.Actors}
          </div>
          <div>
            <span className="font-bold text-violet-400">Tagline: </span>
            {movie.Awards}
          </div>
          <div>
            <span className="font-bold text-violet-400">Country: </span>
            {movie.Country}
          </div>
          <div>
            <span className="font-bold text-violet-400">Language: </span>
            {movie.Language}
          </div>
          <div>
            <span className="font-bold text-violet-400">TMDB Rating: </span>
            <span className="text-amber-400 font-semibold">
              {movie.imdbRating}/10
            </span>{" "}
            <span>({movie.imdbVotes} votes)</span>
          </div>
        </div>
      </div>

      <div className="text-left">
        <h1 className="text-3xl sm:text-4xl text-yellow-500 mb-4 font-semibold">
          Plot of <span className="text-amber-400 font-bold">{movie.Title}</span>
        </h1>
        <p className="text-base sm:text-lg text-gray-200 leading-relaxed">
          {movie.Plot}
        </p>
      </div>
    </div>
  );
}