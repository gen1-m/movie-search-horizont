import axios from "axios";
import { TMDB_BASE, enrichWithProviders } from "@/lib/tmdb";

function shuffle(items = []) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB_API_KEY in .env.local." });
  }

  const rawType = String(req.query.type || "movie").toLowerCase();
  const type = ["movie", "tv", "documentary", "short"].includes(rawType)
    ? rawType
    : "movie";
  const genre =
    typeof req.query.genre === "string" && /^\d+$/.test(req.query.genre.trim())
      ? req.query.genre.trim()
      : "";

  const isTV = type === "tv";
  const endpoint = `${TMDB_BASE}/discover/${isTV ? "tv" : "movie"}`;

  const baseParams = {
    api_key: TMDB_API_KEY,
    include_adult: false,
    sort_by: "popularity.desc",
    "vote_average.gte": type === "short" ? 5.5 : 6.0,
    "vote_count.gte":
      type === "short"
        ? 10
        : type === "documentary"
          ? 20
          : isTV
            ? 50
            : 120,
  };

  if (type === "short") {
    baseParams["with_runtime.lte"] = 45;
    if (genre) baseParams.with_genres = genre;
  } else if (type === "documentary") {
    // 99 is TMDB's Documentary genre ID
    baseParams.with_genres = genre && genre !== "99" ? `99,${genre}` : "99";
  } else if (genre) {
    baseParams.with_genres = genre;
  }

  try {
    // Probe page 1 to learn how many quality pages exist
    const firstRes = await axios.get(endpoint, {
      params: { ...baseParams, page: 1 },
    });

    const totalPages = Math.min(firstRes.data.total_pages || 1, 15);
    let pool = (firstRes.data.results || []).filter((item) => item.poster_path);

    // Pull a random page from the catalog so every spin isn't just top-20 popular
    if (totalPages > 1) {
      const randomPage = 2 + Math.floor(Math.random() * (totalPages - 1));
      try {
        const randRes = await axios.get(endpoint, {
          params: { ...baseParams, page: randomPage },
        });
        const extra = (randRes.data.results || []).filter(
          (item) => item.poster_path,
        );
        pool = [...pool, ...extra];
      } catch {
        // Fall back to page 1 results if random page fails
      }
    }

    const seen = new Set();
    const deduped = [];
    for (const item of pool) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        deduped.push({ ...item, media_type: isTV ? "tv" : "movie" });
      }
    }

    const selected = shuffle(deduped).slice(0, 12);
    const items = await enrichWithProviders(
      selected,
      TMDB_API_KEY,
      3,
      isTV ? "tv" : "movie",
    );

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ items, totalPages });
  } catch (error) {
    console.error("Roulette API error:", error.response?.data || error.message);
    return res.status(502).json({ error: "Failed to fetch roulette titles." });
  }
}