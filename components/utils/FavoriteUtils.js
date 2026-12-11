export const addFavorite = (favorites, movie) => {
  if (!movie?.imdbID || favorites.some((fav) => fav.imdbID === movie.imdbID)) {
    return favorites;
  }
  return [...favorites, movie];
};

export const removeFavorite = (favorites, imdbID) => {
  return favorites.filter((movie) => movie.imdbID !== imdbID);
};

export const getFilteredPopular = (popular, favorites) => {
  return popular.filter(
    (movie) => !favorites.some((fav) => fav.imdbID === movie.imdbID)
  );
};