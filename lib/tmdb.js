import axios from "axios";

export const TMDB_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMG = "https://image.tmdb.org/t/p/w500";

export const DE_PROVIDERS = [
  { id: "8", name: "Netflix" },
  { id: "9", name: "Prime Video" },
  { id: "337", name: "Disney+" },
  { id: "30", name: "WOW" },
  { id: "350", name: "Apple TV+" },
  { id: "531", name: "Paramount+" },
  { id: "298", name: "RTL+" },
  { id: "11", name: "MUBI" },
];

const PROVIDER_NAME_ALIASES = {
  "Amazon Prime Video": "Prime Video",
  "Amazon Prime Video with Ads": "Prime Video",
  "Apple TV Plus": "Apple TV+",
  "Disney Plus": "Disney+",
  "Paramount Plus": "Paramount+",
};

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

export function normalizeMovieSummary(m, providers = []) {
  return {
    imdbID: String(m.id),
    Title: m.title || m.original_title || "Untitled",
    Year: m.release_date ? m.release_date.slice(0, 4) : "N/A",
    Poster: m.poster_path ? `${TMDB_IMG}${m.poster_path}` : "N/A",
    imdbRating: m.vote_average ? m.vote_average.toFixed(1) : "N/A",
    providers,
  };
}

export async function fetchDEProviders(movieId, apiKey, limit = 3) {
  try {
    const { data } = await axios.get(
      `${TMDB_BASE}/movie/${movieId}/watch/providers`,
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

export async function enrichWithProviders(movies, apiKey, limit = 3) {
  return Promise.all(
    movies.map(async (m) => {
      const providers = await fetchDEProviders(m.id, apiKey, limit);
      return normalizeMovieSummary(m, providers);
    })
  );
}