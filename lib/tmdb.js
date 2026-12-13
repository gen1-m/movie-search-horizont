import axios from "axios";

export const TMDB_BASE = "https://api.themoviedb.org/3";
export const TMDB_IMG = "https://image.tmdb.org/t/p/w500";

export const DE_PROVIDERS = [
  { id: "8", name: "Netflix" },
  { id: "9", name: "Prime Video" },
  { id: "337", name: "Disney+" },
  { id: "350", name: "Apple TV+" },
  { id: "11", name: "MUBI" },
  { id: "30", name: "WOW" },
];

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

export async function fetchDEProviders(movieId, apiKey) {
  try {
    const { data } = await axios.get(
      `${TMDB_BASE}/movie/${movieId}/watch/providers`,
      { params: { api_key: apiKey } }
    );
    const flatrate = data.results?.DE?.flatrate || [];
    return flatrate.slice(0, 3).map((p) => p.provider_name);
  } catch {
    return [];
  }
}

export async function enrichWithProviders(movies, apiKey) {
  return Promise.all(
    movies.map(async (m) => {
      const providers = await fetchDEProviders(m.id, apiKey);
      return normalizeMovieSummary(m, providers);
    })
  );
}