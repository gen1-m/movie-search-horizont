export const getMediaKey = (itemOrId, mediaType = "movie") => {
  if (itemOrId && typeof itemOrId === "object") {
    const type = itemOrId.mediaType === "tv" ? "tv" : "movie";
    return `${type}:${itemOrId.imdbID}`;
  }
  const str = String(itemOrId || "");
  if (str.includes(":")) return str;
  const type = mediaType === "tv" ? "tv" : "movie";
  return `${type}:${str}`;
};

export const addFavorite = (favorites, item) => {
  if (!item?.imdbID) return favorites;
  const key = getMediaKey(item);
  if (favorites.some((fav) => getMediaKey(fav) === key)) {
    return favorites;
  }
  const normalized = {
    ...item,
    mediaType: item.mediaType === "tv" ? "tv" : "movie",
  };
  return [...favorites, normalized];
};

export const removeFavorite = (favorites, imdbID, mediaType = "movie") => {
  const key = getMediaKey(imdbID, mediaType);
  return favorites.filter((item) => getMediaKey(item) !== key);
};

export const getFilteredPopular = (popular, favorites) => {
  const favKeys = new Set(favorites.map((fav) => getMediaKey(fav)));
  return popular.filter((item) => !favKeys.has(getMediaKey(item)));
};