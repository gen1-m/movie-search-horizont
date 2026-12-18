import axios from "axios";
import { TMDB_BASE, TMDB_IMG } from "@/lib/tmdb";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const query = String(req.query.q || "").trim();
  const TMDB_API_KEY = process.env.TMDB_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  if (!query) {
    return res.status(200).json({ results: [] });
  }

  try {
    const { data } = await axios.get(`${TMDB_BASE}/search/multi`, {
      params: {
        api_key: TMDB_API_KEY,
        query,
        include_adult: false,
      },
    });

    const movies = [];
    const tvShows = [];
    const people = [];

    for (const item of data.results || []) {
      if (item.media_type === "movie" && movies.length < 4) {
        movies.push({
          type: "movie",
          id: String(item.id),
          title: item.title || item.original_title || "Untitled",
          subtitle: item.release_date ? item.release_date.slice(0, 4) : "Movie",
          rating: item.vote_average ? item.vote_average.toFixed(1) : null,
          image: item.poster_path ? `${TMDB_IMG}${item.poster_path}` : null,
          href: `/movie/${item.id}`,
        });
      } else if (item.media_type === "tv" && tvShows.length < 4) {
        tvShows.push({
          type: "tv",
          id: String(item.id),
          title: item.name || item.original_name || "Untitled",
          subtitle: item.first_air_date
            ? `${item.first_air_date.slice(0, 4)} · TV Series`
            : "TV Series",
          rating: item.vote_average ? item.vote_average.toFixed(1) : null,
          image: item.poster_path ? `${TMDB_IMG}${item.poster_path}` : null,
          href: `/tv/${item.id}`,
        });
      } else if (item.media_type === "person" && people.length < 4) {
        const dept = item.known_for_department || "Film";
        people.push({
          type: "person",
          id: String(item.id),
          title: item.name,
          subtitle: dept,
          rating: null,
          image: item.profile_path ? `${TMDB_IMG}${item.profile_path}` : null,
          href: `/collaborations?personId=${item.id}&personName=${encodeURIComponent(
            item.name
          )}&dept=${encodeURIComponent(dept)}`,
        });
      }
    }

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");
    return res
      .status(200)
      .json({ results: [...movies, ...tvShows, ...people] });
  } catch (error) {
    console.error("Command search error:", error.message);
    return res.status(502).json({ error: "Search failed." });
  }
}