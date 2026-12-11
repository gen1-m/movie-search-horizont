import Link from "next/link";
import Image from "next/image";

export default function MovieCard({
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
    <div className="flex flex-col items-center">
      <div className="image-container p-4 bg-amber-200 w-full max-w-xs rounded-lg flex flex-col items-center">
        <Link href={`/movie/${movie.imdbID}`} className="w-full">
          <img
            alt={movie.Title}
            src={posterSrc}
            className="mx-auto rounded object-cover h-72 w-48"
          />
        </Link>
        <button
          type="button"
          onClick={handleFavoriteClick}
          aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
          className={`mt-3 p-1.5 rounded-full transition ${
            isFavorite ? "bg-red-600" : "bg-white/80 hover:bg-red-600"
          }`}
        >
          <Image
            src="https://img.icons8.com/?size=512&id=O2cHQAU9zMlE&format=png"
            alt=""
            width={28}
            height={28}
          />
        </button>
      </div>

      <Link href={`/movie/${movie.imdbID}`} className="w-full max-w-xs mt-3">
        <div className="image-container p-3 bg-amber-900 rounded-lg text-center text-gray-200">
          <div className="text-lg font-semibold line-clamp-1">{movie.Title}</div>
          <div className="text-sm text-gray-300">{movie.Year}</div>
        </div>
      </Link>
    </div>
  );
}