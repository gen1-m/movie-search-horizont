import axios from "axios";
import { TMDB_BASE, DE_PROVIDERS, enrichWithProviders } from "@/lib/tmdb";

const GENRE_MAP = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  history: 36,
  horror: 27,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  "sci-fi": 878,
  "science fiction": 878,
  thriller: 53,
  war: 10752,
  western: 37,
};

const VIBE_LEXICON = [
  {
    patterns: [/\bnoir\b/i, /\bneo-noir\b/i, /\bdetective\b/i],
    genres: [80, 9648, 53],
    keywords: ["neo-noir", "detective"],
    label: "Neo-Noir & Mystery",
  },
  {
    patterns: [/\bcozy\b/i, /\bwholesome\b/i, /\bfeel[- ]good\b/i, /\bwarm\b/i],
    genres: [35, 10749, 18],
    keywords: ["friendship", "small town"],
    label: "Warm & Feel-Good",
  },
  {
    patterns: [/\bmind[- ]?bending\b/i, /\bsurreal\b/i, /\bpsychological\b/i, /\btwist\b/i],
    genres: [9648, 878, 53],
    keywords: ["mindfuck", "psychological thriller"],
    label: "Mind-Bending",
  },
  {
    patterns: [/\bcyberpunk\b/i, /\bneon\b/i, /\bdystopian\b/i, /\bfuturistic\b/i],
    genres: [878, 53],
    keywords: ["cyberpunk", "dystopia"],
    label: "Neon & Dystopian Sci-Fi",
  },
  {
    patterns: [/\bmelanchol/i, /\bsad\b/i, /\bbittersweet\b/i, /\brainy\b/i, /\blonely\b/i],
    genres: [18, 10749],
    keywords: ["loneliness", "melancholy"],
    label: "Melancholic & Atmospheric",
  },
  {
    patterns: [/\btense\b/i, /\bsuspense/i, /\bedge of/i, /\bgritty\b/i],
    genres: [53, 80],
    keywords: ["suspense", "survival"],
    label: "High-Tension Suspense",
  },
  {
    patterns: [/\bslow[- ]burn\b/i, /\barthouse\b/i, /\bquiet\b/i, /\bmeditative\b/i],
    genres: [18, 9648],
    keywords: ["slow burn"],
    label: "Slow-Burn Arthouse",
  },
];

function parsePromptHeuristic(prompt) {
  const lower = prompt.toLowerCase();
  const genreIds = new Set();
  const keywordTerms = new Set();
  const tags = [];

  for (const [name, id] of Object.entries(GENRE_MAP)) {
    if (new RegExp(`\\b${name}\\b`, "i").test(lower)) {
      genreIds.add(id);
    }
  }

  for (const entry of VIBE_LEXICON) {
    if (entry.patterns.some((rx) => rx.test(lower))) {
      entry.genres.forEach((id) => genreIds.add(id));
      entry.keywords.forEach((kw) => keywordTerms.add(kw));
      tags.push(entry.label);
    }
  }

  // Era / decade detection (e.g. "90s", "1980s", "2000s")
  let releaseGte = null;
  let releaseLte = null;
  const decadeMatch = lower.match(/\b(19\d0|20\d0|\d0)s\b/);
  if (decadeMatch) {
    const raw = decadeMatch[1];
    const startYear = raw.length === 2 ? (Number(raw) >= 30 ? 1900 + Number(raw) : 2000 + Number(raw)) : Number(raw);
    releaseGte = `${startYear}-01-01`;
    releaseLte = `${startYear + 9}-12-31`;
    tags.push(`${startYear}s`);
  }

  // Runtime detection (e.g. "under 2 hours", "under 100 min", "short")
  let maxRuntime = null;
  const hourMatch = lower.match(/(?:under|less than|<)\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)/);
  const minMatch = lower.match(/(?:under|less than|<)\s*(\d+)\s*(?:m|min|mins|minutes)/);
  if (hourMatch) {
    maxRuntime = Math.round(parseFloat(hourMatch[1]) * 60);
    tags.push(`≤ ${maxRuntime} min`);
  } else if (minMatch) {
    maxRuntime = parseInt(minMatch[1], 10);
    tags.push(`≤ ${maxRuntime} min`);
  } else if (/\bshort\b|\bquick\b/.test(lower)) {
    maxRuntime = 100;
    tags.push("≤ 100 min");
  }

  // DE streaming provider detection
  const providerIds = [];
  for (const p of DE_PROVIDERS) {
    const clean = p.name.toLowerCase().replace("+", "\\+");
    if (new RegExp(`\\b${clean}`, "i").test(lower)) {
      providerIds.push(p.id);
      tags.push(p.name);
    }
  }

  return {
    genreIds: Array.from(genreIds),
    keywordTerms: Array.from(keywordTerms).slice(0, 3),
    releaseGte,
    releaseLte,
    maxRuntime,
    providerIds,
    sortBy: /\bhidden gem|\bunderrated|\bobscure/.test(lower)
      ? "vote_average.desc"
      : "popularity.desc",
    summaryTags: tags.length > 0 ? tags : ["Curated Vibe Match"],
  };
}

async function parsePromptWithGemini(prompt, geminiKey) {
  const systemPrompt = `Translate a movie mood/vibe search into TMDB Discover filters for Germany (DE).
Return strict JSON with keys:
- genreIds: array of TMDB genre IDs (Action 28, Adventure 12, Animation 16, Comedy 35, Crime 80, Documentary 99, Drama 18, Family 10751, Fantasy 14, History 36, Horror 27, Music 10402, Mystery 9648, Romance 10749, Sci-Fi 878, Thriller 53, War 10752, Western 37)
- keywordTerms: array of 1-3 short English TMDB plot/aesthetic keywords (e.g. "neo-noir", "time loop", "rain", "heist", "coming of age")
- releaseGte: "YYYY-MM-DD" or null
- releaseLte: "YYYY-MM-DD" or null
- maxRuntime: integer minutes or null
- providerIds: array of DE provider IDs from ["8" (Netflix), "9" (Prime Video), "337" (Disney+), "30" (WOW), "350" (Apple TV+), "531" (Paramount+), "298" (RTL+), "11" (MUBI)]
- sortBy: "popularity.desc" or "vote_average.desc"
- summaryTags: array of 2-4 concise editorial pill labels describing the interpreted vibe`;

  const { data } = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
    {
      contents: [
        {
          parts: [{ text: `${systemPrompt}\n\nUser query: "${prompt}"` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    },
    { timeout: 8000 }
  );

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error("Empty Gemini response");
  return JSON.parse(rawText);
}

async function resolveKeywordIds(terms = [], tmdbKey) {
  if (!Array.isArray(terms) || terms.length === 0) return [];
  const lookups = await Promise.all(
    terms.slice(0, 3).map(async (term) => {
      try {
        const { data } = await axios.get(`${TMDB_BASE}/search/keyword`, {
          params: { api_key: tmdbKey, query: term },
        });
        return data.results?.[0]?.id || null;
      } catch {
        return null;
      }
    })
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

  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  try {
    let parsed;
    let engine = "heuristic";

    if (GEMINI_API_KEY) {
      try {
        parsed = await parsePromptWithGemini(prompt, GEMINI_API_KEY);
        engine = "gemini";
      } catch {
        parsed = parsePromptHeuristic(prompt);
      }
    } else {
      parsed = parsePromptHeuristic(prompt);
    }

    const keywordIds = await resolveKeywordIds(parsed.keywordTerms, TMDB_API_KEY);

    const discoverParams = {
      api_key: TMDB_API_KEY,
      sort_by: parsed.sortBy || "popularity.desc",
      "vote_count.gte": 80,
      include_adult: false,
      page: 1,
      ...(parsed.genreIds?.length ? { with_genres: parsed.genreIds.join(",") } : {}),
      ...(keywordIds.length ? { with_keywords: keywordIds.join("|") } : {}),
      ...(parsed.releaseGte ? { "primary_release_date.gte": parsed.releaseGte } : {}),
      ...(parsed.releaseLte ? { "primary_release_date.lte": parsed.releaseLte } : {}),
      ...(parsed.maxRuntime ? { "with_runtime.lte": parsed.maxRuntime } : {}),
      ...(parsed.providerIds?.length
        ? {
            watch_region: "DE",
            with_watch_providers: parsed.providerIds
              .map((p) => (String(p) === "9" ? "9|2100" : String(p)))
              .join("|"),
            with_watch_monetization_types: "flatrate|free",
          }
        : {}),
    };

    let { data } = await axios.get(`${TMDB_BASE}/discover/movie`, {
      params: discoverParams,
    });

    // If strict genre + keyword intersection returns too few results, relax keywords
    if ((data.results || []).length < 4 && discoverParams.with_keywords) {
      const { with_keywords, ...relaxedParams } = discoverParams;
      const retry = await axios.get(`${TMDB_BASE}/discover/movie`, {
        params: relaxedParams,
      });
      data = retry.data;
    }

    const rawMovies = (data.results || []).filter((m) => m.poster_path).slice(0, 15);
    const movies = await enrichWithProviders(rawMovies, TMDB_API_KEY);

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({
      movies,
      tags: parsed.summaryTags || [],
      engine,
    });
  } catch (error) {
    console.error("Vibe search error:", error.response?.data || error.message);
    return res.status(502).json({ error: "Failed to run vibe search." });
  }
}