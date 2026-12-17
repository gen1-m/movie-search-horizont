import axios from "axios";
import { TMDB_BASE, enrichWithProviders } from "@/lib/tmdb";

const SYSTEM_PROMPT = `You are a cinema expert and search query translator for a German (DE) movie discovery app.
Given a user's natural-language movie request (which may include typos, slang like "rom com", moods, actors, directors, decades, runtimes, or German streaming platforms), return strict JSON with:
- suggestedTitles: array of 6 to 10 real, well-known movie titles (exact English release titles) that best match the user's request, ordered by relevance. If the user specifies an actor, director, genre, era, or mood, every title MUST satisfy those constraints.
- genreIds: array of TMDB genre IDs (Action 28, Adventure 12, Animation 16, Comedy 35, Crime 80, Documentary 99, Drama 18, Family 10751, Fantasy 14, History 36, Horror 27, Music 10402, Mystery 9648, Romance 10749, Sci-Fi 878, Thriller 53, War 10752, Western 37)
- directorNames: array of properly spelled director full names (e.g. ["Christopher Nolan"]), or []
- actorNames: array of properly spelled actor full names (e.g. ["Matthew McConaughey"]), or []
- releaseGte: "YYYY-MM-DD" or null
- releaseLte: "YYYY-MM-DD" or null
- maxRuntime: integer minutes or null
- providerIds: array of DE provider IDs from ["8" (Netflix), "9" (Prime Video), "337" (Disney+), "30" (WOW), "350" (Apple TV+), "531" (Paramount+), "298" (RTL+), "11" (MUBI)]
- sortBy: "popularity.desc" or "vote_average.desc"
- summaryTags: array of 2 to 4 clean, properly capitalized pills showing how you understood the prompt (e.g. ["Matthew McConaughey", "Romantic Comedy"])`;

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
    { timeout: 10000 },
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
    }),
  );
  return results.filter(Boolean);
}

async function resolveTitlesToTMDB(titles = [], tmdbKey) {
  if (!Array.isArray(titles) || titles.length === 0) return [];
  const lookups = await Promise.all(
    titles.slice(0, 10).map(async (title) => {
      try {
        const { data } = await axios.get(`${TMDB_BASE}/search/movie`, {
          params: { api_key: tmdbKey, query: title, include_adult: false },
        });
        const results = (data.results || []).filter((m) => m.poster_path);
        const normalized = title.toLowerCase().trim();
        return (
          results.find(
            (m) =>
              m.title?.toLowerCase() === normalized ||
              m.original_title?.toLowerCase() === normalized,
          ) ||
          results[0] ||
          null
        );
      } catch {
        return null;
      }
    }),
  );
  return lookups.filter(Boolean);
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
    if (manualYear) manualParts.push(`release year ${manualYear}`);
    if (manualMaxRuntime) manualParts.push(`max runtime ${manualMaxRuntime} min`);
    if (manualProviders.length > 0) {
      manualParts.push(`DE provider IDs [${manualProviders.join(", ")}]`);
    }

    const parsed = await askGemini(
      prompt,
      GEMINI_API_KEY,
      manualParts.join(", "),
    );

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
      effectiveReleaseLte,
    );

    const [crewIds, castIds, titleMatches] = await Promise.all([
      resolvePersonIds(parsed.directorNames, TMDB_API_KEY),
      resolvePersonIds(parsed.actorNames, TMDB_API_KEY),
      hasHardConstraint
        ? Promise.resolve([])
        : resolveTitlesToTMDB(parsed.suggestedTitles, TMDB_API_KEY),
    ]);

    const discoverParams = {
      api_key: TMDB_API_KEY,
      sort_by: parsed.sortBy || "popularity.desc",
      "vote_count.gte": crewIds.length || castIds.length ? 20 : 60,
      include_adult: false,
      page: 1,
      ...(parsed.genreIds?.length
        ? { with_genres: parsed.genreIds.join(",") }
        : {}),
      ...(crewIds.length ? { with_crew: crewIds.join(",") } : {}),
      ...(castIds.length ? { with_cast: castIds.join(",") } : {}),
      ...(effectiveReleaseGte
        ? { "primary_release_date.gte": effectiveReleaseGte }
        : {}),
      ...(effectiveReleaseLte
        ? { "primary_release_date.lte": effectiveReleaseLte }
        : {}),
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

    let discoverMatches = [];
    try {
      const { data } = await axios.get(`${TMDB_BASE}/discover/movie`, {
        params: discoverParams,
      });
      discoverMatches = (data.results || []).filter((m) => m.poster_path);
    } catch {
      discoverMatches = [];
    }

    // Strictly respect Discover results whenever a hard constraint (year, runtime, DE provider) is active
    const ordered = hasHardConstraint
      ? discoverMatches
      : [...titleMatches, ...discoverMatches];

    const seen = new Set();
    const deduped = [];
    for (const m of ordered) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        deduped.push(m);
      }
    }

    const movies = await enrichWithProviders(
      deduped.slice(0, 15),
      TMDB_API_KEY,
    );

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({
      movies,
      tags: parsed.summaryTags || [],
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