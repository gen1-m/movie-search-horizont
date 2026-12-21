import axios from "axios";
import { DE_PROVIDERS, PROVIDER_NAME_ALIASES } from "@/constants/filters";

export { DE_PROVIDERS };

export const TMDB_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMG = "https://image.tmdb.org/t/p/w500";

function normalizeProviderNames(rawList = []) {
  const seen = new Set();
  const normalized = [];

  for (const item of rawList) {
    const label =
      PROVIDER_NAME_ALIASES[item.provider_name] || item.provider_name;
    if (label && !seen.has(label)) {
      seen.add(label);
      normalized.push(label);
    }
  }

  return normalized;
}

export function normalizeMediaSummary(
  item,
  providers = [],
  mediaType = "movie"
) {
  const resolvedType =
    item.media_type === "tv" || mediaType === "tv" ? "tv" : "movie";
  const dateStr =
    resolvedType === "tv" ? item.first_air_date : item.release_date;

  return {
    imdbID: String(item.id),
    mediaType: resolvedType,
    Title:
      item.title ||
      item.name ||
      item.original_title ||
      item.original_name ||
      "Untitled",
    Year: dateStr ? dateStr.slice(0, 4) : "N/A",
    Poster: item.poster_path ? `${TMDB_IMG}${item.poster_path}` : "N/A",
    imdbRating: item.vote_average ? item.vote_average.toFixed(1) : "N/A",
    providers,
  };
}

export function normalizeMovieSummary(m, providers = []) {
  return normalizeMediaSummary(m, providers, "movie");
}

export async function fetchDEProviders(
  id,
  apiKey,
  limit = 3,
  mediaType = "movie"
) {
  const type = mediaType === "tv" ? "tv" : "movie";
  try {
    const { data } = await axios.get(
      `${TMDB_BASE}/${type}/${id}/watch/providers`,
      { params: { api_key: apiKey } }
    );
    const de = data.results?.DE || {};
    const combined = [...(de.flatrate || []), ...(de.free || [])];
    const clean = normalizeProviderNames(combined);
    return typeof limit === "number" ? clean.slice(0, limit) : clean;
  } catch {
    return [];
  }
}

export async function enrichWithProviders(
  items,
  apiKey,
  limit = 3,
  defaultMediaType = "movie"
) {
  return Promise.all(
    items.map(async (item) => {
      const type =
        item.media_type === "tv" || defaultMediaType === "tv" ? "tv" : "movie";
      const providers = await fetchDEProviders(item.id, apiKey, limit, type);
      return normalizeMediaSummary(item, providers, type);
    })
  );
}