import axios from "axios";
import {
  TMDB_BASE,
  TMDB_IMG,
  fetchDEProviders,
  normalizeMediaSummary,
} from "@/lib/tmdb";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const id = typeof req.query.id === "string" ? req.query.id.trim() : "";
  if (!id) {
    return res.status(400).json({ error: "Missing TV show id." });
  }

  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    return res
      .status(500)
      .json({ error: "Missing TMDB_API_KEY in .env.local." });
  }

  try {
    const [{ data }, providers] = await Promise.all([
      axios.get(`${TMDB_BASE}/tv/${id}`, {
        params: {
          api_key: TMDB_API_KEY,
          append_to_response: "credits,videos,recommendations",
        },
      }),
      fetchDEProviders(id, TMDB_API_KEY, null, "tv"),
    ]);

    const firstYear = data.first_air_date
      ? data.first_air_date.slice(0, 4)
      : "N/A";
    const lastYear = data.last_air_date ? data.last_air_date.slice(0, 4) : "";
    const yearLabel =
      data.status === "Ended" && lastYear && lastYear !== firstYear
        ? `${firstYear}–${lastYear}`
        : firstYear !== "N/A"
          ? `${firstYear}${data.status === "Returning Series" ? "–Present" : ""}`
          : "N/A";

    const youtubeVideos = (data.videos?.results || []).filter(
      (v) => v.site === "YouTube",
    );
    const trailer =
      youtubeVideos.find((v) => v.type === "Trailer" && v.official) ||
      youtubeVideos.find((v) => v.type === "Trailer") ||
      youtubeVideos.find((v) => v.type === "Teaser") ||
      null;

    const cast = (data.credits?.cast || []).slice(0, 10).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || "",
      image: c.profile_path ? `${TMDB_IMG}${c.profile_path}` : null,
    }));

    const creators = (data.created_by || []).map((c) => ({
      id: c.id,
      name: c.name,
    }));

    const similar = (data.recommendations?.results || [])
      .filter((r) => r.poster_path)
      .slice(0, 5)
      .map((r) => normalizeMediaSummary(r, [], "tv"));

    const show = {
      imdbID: String(data.id),
      mediaType: "tv",
      Title: data.name || data.original_name || "Untitled",
      Year: yearLabel,
      Poster: data.poster_path ? `${TMDB_IMG}${data.poster_path}` : "N/A",
      imdbRating: data.vote_average ? data.vote_average.toFixed(1) : "N/A",
      Plot: data.overview || "No overview available.",
      Genres: (data.genres || []).map((g) => g.name),
      Seasons: data.number_of_seasons || null,
      Episodes: data.number_of_episodes || null,
      EpisodeRuntime: data.episode_run_time?.[0] || null,
      Status: data.status || "",
      Creators: creators,
      Cast: cast,
      TrailerKey: trailer?.key || null,
      providers,
      similar,
    };

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({ show });
  } catch (error) {
    console.error("TV detail error:", error.response?.data || error.message);
    return res.status(404).json({ error: "TV show not found." });
  }
}
