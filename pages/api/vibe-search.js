import axios from "axios";
import { TMDB_BASE, enrichWithProviders } from "@/lib/tmdb";

const SYSTEM_PROMPT = `You are a film and TV expert and search query translator for a German (DE) entertainment discovery app supporting BOTH movies and TV series/sitcoms.
Given a user's natural-language request (which may include typos, slang like "rom com" or "sitcom", moods, actors, directors, creators, decades, runtimes, or German streaming platforms), return strict JSON with:
- mediaType: "movie", "tv", or "both" (use "tv" for shows/series/sitcoms/TV references like "shows like Big Bang Theory"; use "movie" for movies/films; use "both" if unspecified)
- suggestedItems: array of 6 to 10 real, well-known matches ordered by relevance, each as { "title": "Exact English title", "mediaType": "movie" | "tv" }. Every item MUST satisfy the requested mediaType, actor/director/creator, genre, era, or mood.
- movieGenreIds: array of TMDB MOVIE genre IDs (Action 28, Adventure 12, Animation 16, Comedy 35, Crime 80, Documentary 99, Drama 18, Family 10751, Fantasy 14, History 36, Horror 27, Music 10402, Mystery 9648, Romance 10749, Sci-Fi 878, Thriller 53, War 10752, Western 37)
- tvGenreIds: array of TMDB TV genre IDs (Action & Adventure 10759, Animation 16, Comedy 35, Crime 80, Documentary 99, Drama 18, Family 10751, Kids 10762, Mystery 9648, Reality 10764, Sci-Fi & Fantasy 10765, Soap 10766, Talk 10767, War & Politics 10768, Western 37)
- directorNames: array of properly spelled director/creator full names (e.g. ["Christopher Nolan"]), or []
- actorNames: array of properly spelled actor full names (e.g. ["Matthew McConaughey"]), or []
- releaseGte: "YYYY-MM-DD" or null
- releaseLte: "YYYY-MM-DD" or null
- maxRuntime: integer minutes or null (movie runtime, or episode runtime for TV)
- providerIds: array of DE provider IDs from ["8" (Netflix), "9" (Prime Video), "337" (Disney+), "30" (WOW), "350" (Apple TV+), "531" (Paramount+), "298" (RTL+), "11" (MUBI)]
- sortBy: "popularity.desc" or "vote_average.desc"
- summaryTags: array of 2 to 4 clean, properly capitalized pills showing how you understood the prompt (e.g. ["Sitcom", "Shows Like TBBT", "TV Series"])`;

async function askGemini(prompt, apiKey, manualContext = "") {
  const userMessage = manualContext
    ? `User prompt: "${prompt}"\nActive manual filters (must respect): ${manualContext}`
    : `User prompt: "${prompt}"`;

  const { data } = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      contents: [
        {
          parts: [{ text: `${SYSTEM_PROMPT}\n\n${userMessage}` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    },
    { timeout: 10000 }
  );

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty response from Gemini");
  return JSON.parse(text);
}

async function resolvePersonIds(names = [], tmdbKey) {
  if (!Array.isArray(names) || names.length === 0) return [];
  const results = await Promise.all(
    names.slice(0, 3).map(async (name) => {
      try {
        const { data } = await axios.get(`${TMDB_BASE}/search/person`, {
          params: { api_key: tmdbKey, query: name, include_adult: false },
        });
        return data.results?.[0]?.id || null;
      } catch {
        return null;
      }
    })
  );
  return results.filter(Boolean);
}

async function resolveSuggestedItems(items = [], fallbackType, tmdbKey) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const lookups = await Promise.all(
    items.slice(0, 10).map(async (entry) => {
      const title = typeof entry === "string" ? entry : entry?.title;
      if (!title) return null;

      const type =
        fallbackType === "tv" || fallbackType === "movie"
          ? fallbackType
          : entry?.mediaType === "tv"
            ? "tv"
            : "movie";

      try {
        const { data } = await axios.get(`${TMDB_BASE}/search/${type}`, {
          params: { api_key: tmdbKey, query: title, include_adult: false },
        });
        const results = (data.results || []).filter((r) => r.poster_path);
        const normalized = title.toLowerCase().trim();
        const match =
          results.find((r) => {
            const name = (type === "tv" ? r.name : r.title) || "";
            const orig =
              (type === "tv" ? r.original_name : r.original_title) || "";
            return (
              name.toLowerCase() === normalized ||
              orig.toLowerCase() === normalized
            );
          }) || results[0];

        return match ? { ...match, media_type: type } : null;
      } catch {
        return null;
      }
    })
  );

  return lookups.filter(Boolean);
}

async function discoverMedia(type, params, tmdbKey) {
  try {
    const { data } = await axios.get(`${TMDB_BASE}/discover/${type}`, {
      params: { api_key: tmdbKey, ...params },
    });
    return (data.results || [])
      .filter((r) => r.poster_path)
      .map((r) => ({ ...r, media_type: type }));
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const prompt = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!prompt) {
    return res.status(400).json({ error: "Missing vibe query." });
  }

  const manualMediaType =
    req.query.mediaType === "movie" || req.query.mediaType === "tv"
      ? req.query.mediaType
      : "";
  const manualYear =
    typeof req.query.year === "string" && /^\d{4}$/.test(req.query.year)
      ? req.query.year
      : "";
  const manualMaxRuntime =
    typeof req.query.maxRuntime === "string" && req.query.maxRuntime.trim()
      ? parseInt(req.query.maxRuntime, 10)
      : null;
  const manualProviders =
    typeof req.query.providers === "string" && req.query.providers.trim()
      ? req.query.providers
          .split(",")
          .map((p) => p.trim())
          .filter(Boolean)
      : [];

  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  if (!TMDB_API_KEY) {
    return res
      .status(500)
      .json({ error: "Missing TMDB_API_KEY in .env.local." });
  }
  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      error:
        "Missing GEMINI_API_KEY in .env.local. Add it and restart the server.",
    });
  }

  try {
    const manualParts = [];
    if (manualMediaType) {
      manualParts.push(
        `mediaType MUST be "${manualMediaType}" only`,
      );
    }
    if (manualYear) manualParts.push(`release/first-air year ${manualYear}`);
    if (manualMaxRuntime) {
      manualParts.push(`max runtime ${manualMaxRuntime} min`);
    }
    if (manualProviders.length > 0) {
      manualParts.push(`DE provider IDs [${manualProviders.join(", ")}]`);
    }

    const parsed = await askGemini(
      prompt,
      GEMINI_API_KEY,
      manualParts.join(", ")
    );

    const mediaType =
      manualMediaType ||
      (["movie", "tv", "both"].includes(parsed.mediaType)
        ? parsed.mediaType
        : "movie");
    const includeMovies = mediaType === "movie" || mediaType === "both";
    const includeTV = mediaType === "tv" || mediaType === "both";

    const effectiveProviders =
      manualProviders.length > 0 ? manualProviders : parsed.providerIds || [];
    const effectiveMaxRuntime = manualMaxRuntime || parsed.maxRuntime || null;
    const effectiveReleaseGte = manualYear
      ? `${manualYear}-01-01`
      : parsed.releaseGte || null;
    const effectiveReleaseLte = manualYear
      ? `${manualYear}-12-31`
      : parsed.releaseLte || null;

    const hasHardConstraint = Boolean(
      effectiveProviders.length ||
        effectiveMaxRuntime ||
        effectiveReleaseGte ||
        effectiveReleaseLte
    );

    const [crewIds, castIds, titleMatches] = await Promise.all([
      resolvePersonIds(parsed.directorNames, TMDB_API_KEY),
      resolvePersonIds(parsed.actorNames, TMDB_API_KEY),
      hasHardConstraint
        ? Promise.resolve([])
        : resolveSuggestedItems(
            parsed.suggestedItems || parsed.suggestedTitles,
            mediaType,
            TMDB_API_KEY
          ),
    ]);

    const sharedParams = {
      sort_by: parsed.sortBy || "popularity.desc",
      "vote_count.gte": crewIds.length || castIds.length ? 20 : 60,
      include_adult: false,
      page: 1,
      ...(effectiveMaxRuntime
        ? { "with_runtime.lte": effectiveMaxRuntime }
        : {}),
      ...(effectiveProviders.length
        ? {
            watch_region: "DE",
            with_watch_providers: effectiveProviders
              .map((p) => (String(p) === "9" ? "9|2100" : String(p)))
              .join("|"),
            with_watch_monetization_types: "flatrate|free",
          }
        : {}),
    };

    const discoverTasks = [];
    if (includeMovies) {
      discoverTasks.push(
        discoverMedia(
          "movie",
          {
            ...sharedParams,
            ...(parsed.movieGenreIds?.length
              ? { with_genres: parsed.movieGenreIds.join(",") }
              : {}),
            ...(crewIds.length ? { with_crew: crewIds.join(",") } : {}),
            ...(castIds.length ? { with_cast: castIds.join(",") } : {}),
            ...(effectiveReleaseGte
              ? { "primary_release_date.gte": effectiveReleaseGte }
              : {}),
            ...(effectiveReleaseLte
              ? { "primary_release_date.lte": effectiveReleaseLte }
              : {}),
          },
          TMDB_API_KEY
        )
      );
    }
    if (includeTV) {
      discoverTasks.push(
        discoverMedia(
          "tv",
          {
            ...sharedParams,
            ...(parsed.tvGenreIds?.length
              ? { with_genres: parsed.tvGenreIds.join(",") }
              : {}),
            ...(effectiveReleaseGte
              ? { "first_air_date.gte": effectiveReleaseGte }
              : {}),
            ...(effectiveReleaseLte
              ? { "first_air_date.lte": effectiveReleaseLte }
              : {}),
          },
          TMDB_API_KEY
        )
      );
    }

    const discoverGroups = await Promise.all(discoverTasks);
    const discoverMatches =
      discoverGroups.length === 2
        ? discoverGroups[0].flatMap((m, i) =>
            discoverGroups[1][i] ? [m, discoverGroups[1][i]] : [m]
          )
        : discoverGroups[0] || [];

    const ordered = hasHardConstraint
      ? discoverMatches
      : [...titleMatches, ...discoverMatches];

    const seen = new Set();
    const deduped = [];
    for (const item of ordered) {
      const key = `${item.media_type}:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }

    const movies = await enrichWithProviders(
      deduped.slice(0, 15),
      TMDB_API_KEY,
      3
    );

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({
      movies,
      tags: parsed.summaryTags || [],
      mediaType,
      engine: "gemini",
    });
  } catch (error) {
    const detail =
      error.response?.data?.error?.message ||
      error.message ||
      "Gemini request failed.";
    console.error("Vibe search error:", detail);
    return res.status(502).json({ error: detail });
  }
}