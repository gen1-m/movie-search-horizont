export function getMediaKey(itemOrId, mediaType = "movie") {
  if (itemOrId && typeof itemOrId === "object") {
    const type = itemOrId.mediaType === "tv" ? "tv" : "movie";
    return `${type}:${itemOrId.imdbID}`;
  }
  const str = String(itemOrId || "");
  if (str.includes(":")) return str;
  const type = mediaType === "tv" ? "tv" : "movie";
  return `${type}:${str}`;
}

export function dedupeByMediaKey(items = []) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item?.imdbID) continue;
    const key = getMediaKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

export function addFavorite(favorites, item) {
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
}

export function removeFavorite(favorites, imdbID, mediaType = "movie") {
  const key = getMediaKey(imdbID, mediaType);
  return favorites.filter((item) => getMediaKey(item) !== key);
}

export function getFilteredPopular(popular, favorites) {
  const favKeys = new Set(favorites.map((fav) => getMediaKey(fav)));
  return popular.filter((item) => !favKeys.has(getMediaKey(item)));
}