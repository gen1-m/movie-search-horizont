import axios from "axios";
import { TMDB_BASE, DE_PROVIDERS, enrichWithProviders } from "@/lib/tmdb";

const GENRE_MAP = {
  action: 28,
  adventure: 12,
  animation: 16,
  anime: 16,
  comedy: 35,
  funny: 35,
  crime: 80,
  gangster: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  magic: 14,
  history: 36,
  historical: 36,
  horror: 27,
  scary: 27,
  music: 10402,
  musical: 10402,
  mystery: 9648,
  whodunit: 9648,
  romance: 10749,
  romantic: 10749,
  love: 10749,
  "sci-fi": 878,
  scifi: 878,
  "science fiction": 878,
  space: 878,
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
    keywords: ["psychological thriller", "twist ending"],
    label: "Mind-Bending",
  },
  {
    patterns: [/\bcyberpunk\b/i, /\bneon\b/i, /\bdystopian\b/i, /\bfuturistic\b/i],
    genres: [878, 53],
    keywords: ["cyberpunk", "dystopia"],
    label: "Neon & Dystopian",
  },
  {
    patterns: [/\bmelanchol/i, /\bsad\b/i, /\bbittersweet\b/i, /\brainy\b/i, /\blonely\b/i],
    genres: [18, 10749],
    keywords: ["loneliness", "melancholy"],
    label: "Melancholic & Atmospheric",
  },
  {
    patterns: [/\btense\b/i, /\bsuspense/i, /\bedge of/i, /\bgritty\b/i, /\bdark\b/i],
    genres: [53, 80],
    keywords: ["suspense", "survival"],
    label: "Dark & Tense",
  },
  {
    patterns: [/\bslow[- ]burn\b/i, /\barthouse\b/i, /\bquiet\b/i, /\bmeditative\b/i],
    genres: [18],
    keywords: ["slow burn"],
    label: "Slow-Burn Arthouse",
  },
];

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "about", "like", "movie", "movies", "film", "films", "watch",
  "something", "good", "great", "best", "under", "less", "than", "more",
  "hour", "hours", "min", "mins", "minutes", "stream", "streaming", "germany",
  "de", "me", "i", "want", "find", "show", "night", "tonight", "vibe", "mood",
  "starring", "featuring", "directed", "actor", "actress", "director", "cast",
]);

function extractPersonPhrase(prompt) {
  // Capture name after "starring ...", "featuring ...", "directed by ...", or "with <Capitalized/Name>"
  const match = prompt.match(
    /\b(?:starring|featuring|directed by|by|with)\s+([a-zA-ZÀ-ÿ' .-]+?)(?=\s+(?:on|in|under|less|from|during|before|after)\b|$)/i
  );
  if (!match) return null;

  const candidate = match[1].trim();
  const words = candidate.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return null;
  if (words.some((w) => GENRE_MAP[w.toLowerCase()] || STOP_WORDS.has(w.toLowerCase()))) {
    return null;
  }
  return candidate;
}

function extractCustomKeywords(prompt, personPhrase = null) {
  let cleaned = prompt.toLowerCase();

  if (personPhrase) {
    cleaned = cleaned.replace(personPhrase.toLowerCase(), " ");
  }

  for (const p of DE_PROVIDERS) {
    cleaned = cleaned.replace(new RegExp(p.name.toLowerCase().replace("+", "\\+"), "g"), " ");
  }

  cleaned = cleaned
    .replace(/\b(19\d0|20\d0|\d0)s\b/g, " ")
    .replace(/(?:under|less than|<)\s*\d+(?:\.\d+)?\s*(?:h|hr|hrs|hour|hours|m|min|mins|minutes)/g, " ")
    .replace(/[^a-z0-9\s-]/g, " ");

  const words = cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !GENRE_MAP[w]);

  return [...new Set(words)].slice(0, 3);
}

function parsePromptHeuristic(prompt) {
  const lower = prompt.toLowerCase();
  const genreIds = new Set();
  const keywordTerms = new Set();
  const tags = [];

  const personPhrase = extractPersonPhrase(prompt);
  const personNames = personPhrase ? [personPhrase] : [];

  for (const [name, id] of Object.entries(GENRE_MAP)) {
    if (new RegExp(`\\b${name}\\b`, "i").test(lower)) {
      genreIds.add(id);
      tags.push(name.charAt(0).toUpperCase() + name.slice(1));
    }
  }

  for (const entry of VIBE_LEXICON) {
    if (entry.patterns.some((rx) => rx.test(lower))) {
      entry.genres.forEach((id) => genreIds.add(id));
      entry.keywords.forEach((kw) => keywordTerms.add(kw));
      tags.push(entry.label);
    }
  }

  const customTerms = extractCustomKeywords(prompt, personPhrase);
  customTerms.forEach((term) => {
    keywordTerms.add(term);
    tags.push(term);
  });

  // Era / decade detection
  let releaseGte = null;
  let releaseLte = null;
  const decadeMatch = lower.match(/\b(19\d0|20\d0|\d0)s\b/);
  if (decadeMatch) {
    const raw = decadeMatch[1];
    const startYear =
      raw.length === 2
        ? Number(raw) >= 30
          ? 1900 + Number(raw)
          : 2000 + Number(raw)
        : Number(raw);
    releaseGte = `${startYear}-01-01`;
    releaseLte = `${startYear + 9}-12-31`;
    tags.push(`${startYear}s`);
  }

  // Runtime detection
  let maxRuntime = null;
  const hourMatch = lower.match(
    /(?:under|less than|<)\s*(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)/
  );
  const minMatch = lower.match(
    /(?:under|less than|<)\s*(\d+)\s*(?:m|min|mins|minutes)/
  );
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

  const uniqueTags = [...new Set(tags)].slice(0, 5);

  return {
    genreIds: Array.from(genreIds),
    personNames,
    keywordTerms: Array.from(keywordTerms).slice(0, 4),
    fallbackQuery: customTerms.join(" ") || prompt,
    releaseGte,
    releaseLte,
    maxRuntime,
    providerIds,
    sortBy: /\bhidden gem|\bunderrated|\bobscure/.test(lower)
      ? "vote_average.desc"
      : "popularity.desc",
    summaryTags: uniqueTags.length > 0 ? uniqueTags : ["Custom Vibe"],
  };
}

const VIBE_SYSTEM_PROMPT = `Translate a movie mood/vibe search into TMDB Discover filters for Germany (DE).
Return strict JSON with keys:
- genreIds: array of TMDB genre IDs (Action 28, Adventure 12, Animation 16, Comedy 35, Crime 80, Documentary 99, Drama 18, Family 10751, Fantasy 14, History 36, Horror 27, Music 10402, Mystery 9648, Romance 10749, Sci-Fi 878, Thriller 53, War 10752, Western 37)
- personNames: array of actor or director names mentioned (correct spelling if misspelled, e.g. ["Matthew McConaughey"]), or []
- keywordTerms: array of 0-3 short English TMDB plot/aesthetic keywords (e.g. "neo-noir", "time loop", "heist") — NEVER put actor/director names here
- fallbackQuery: 1-3 core search words if Discover finds nothing
- releaseGte: "YYYY-MM-DD" or null
- releaseLte: "YYYY-MM-DD" or null
- maxRuntime: integer minutes or null
- providerIds: array of DE provider IDs from ["8" (Netflix), "9" (Prime Video), "337" (Disney+), "30" (WOW), "350" (Apple TV+), "531" (Paramount+), "298" (RTL+), "11" (MUBI)]
- sortBy: "popularity.desc" or "vote_average.desc"
- summaryTags: array of 2-4 concise editorial pill labels describing the interpreted vibe`;

async function parsePromptWithGroq(prompt, groqKey) {
  const { data } = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.3-70b-versatile",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: VIBE_SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    },
    {
      headers: { Authorization: `Bearer ${groqKey}` },
      timeout: 6000,
    }
  );
  const rawText = data?.choices?.[0]?.message?.content;
  if (!rawText) throw new Error("Empty Groq response");
  return JSON.parse(rawText);
}

async function parsePromptWithGemini(prompt, geminiKey) {
  const { data } = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${geminiKey}`,
    {
      contents: [
        {
          parts: [{ text: `${VIBE_SYSTEM_PROMPT}\n\nUser query: "${prompt}"` }],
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

async function resolvePersonIds(names = [], tmdbKey) {
  if (!Array.isArray(names) || names.length === 0) return [];
  const lookups = await Promise.all(
    names.slice(0, 3).map(async (name) => {
      try {
        const { data } = await axios.get(`${TMDB_BASE}/search/person`, {
          params: { api_key: tmdbKey, query: name, include_adult: false },
        });
        const top = data.results?.[0];
        return top ? { id: top.id, name: top.name } : null;
      } catch {
        return null;
      }
    })
  );
  return lookups.filter(Boolean);
}

async function resolveKeywordIds(terms = [], tmdbKey) {
  if (!Array.isArray(terms) || terms.length === 0) return [];
  const lookups = await Promise.all(
    terms.slice(0, 4).map(async (term) => {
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
  return [...new Set(lookups.filter(Boolean))];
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
  const GROQ_API_KEY = process.env.GROQ_API_KEY;
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  try {
    let parsed;
    let engine = "heuristic";

    if (GROQ_API_KEY) {
      try {
        parsed = await parsePromptWithGroq(prompt, GROQ_API_KEY);
        engine = "groq";
      } catch {
        parsed = parsePromptHeuristic(prompt);
      }
    } else if (GEMINI_API_KEY) {
      try {
        parsed = await parsePromptWithGemini(prompt, GEMINI_API_KEY);
        engine = "gemini";
      } catch {
        parsed = parsePromptHeuristic(prompt);
      }
    } else {
      parsed = parsePromptHeuristic(prompt);
    }

    const [resolvedPeople, keywordIds] = await Promise.all([
      resolvePersonIds(parsed.personNames, TMDB_API_KEY),
      resolveKeywordIds(parsed.keywordTerms, TMDB_API_KEY),
    ]);

    const personIds = resolvedPeople.map((p) => p.id);

    // Surface canonical resolved person names in the interpreted pills
    const summaryTags = [...(parsed.summaryTags || [])];
    for (const p of resolvedPeople) {
      if (!summaryTags.some((t) => t.toLowerCase() === p.name.toLowerCase())) {
        summaryTags.unshift(p.name);
      }
    }

    const hasSpecificFilter =
      (parsed.genreIds?.length || 0) > 0 ||
      personIds.length > 0 ||
      keywordIds.length > 0 ||
      Boolean(parsed.releaseGte) ||
      Boolean(parsed.maxRuntime) ||
      (parsed.providerIds?.length || 0) > 0;

    let rawMovies = [];

    if (hasSpecificFilter) {
      // Join genres with "," (AND) first so "romantic comedy" requires BOTH Romance & Comedy
      const baseParams = {
        api_key: TMDB_API_KEY,
        sort_by: parsed.sortBy || "popularity.desc",
        "vote_count.gte": personIds.length > 0 ? 20 : 60,
        include_adult: false,
        page: 1,
        ...(parsed.genreIds?.length
          ? { with_genres: parsed.genreIds.join(",") }
          : {}),
        ...(personIds.length ? { with_people: personIds.join(",") } : {}),
        ...(keywordIds.length ? { with_keywords: keywordIds.join("|") } : {}),
        ...(parsed.releaseGte
          ? { "primary_release_date.gte": parsed.releaseGte }
          : {}),
        ...(parsed.releaseLte
          ? { "primary_release_date.lte": parsed.releaseLte }
          : {}),
        ...(parsed.maxRuntime
          ? { "with_runtime.lte": parsed.maxRuntime }
          : {}),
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
        params: baseParams,
      });

      // Fallback 1: relax keywords while keeping actor/director and AND genres intact
      if ((data.results || []).length < 4 && baseParams.with_keywords) {
        const { with_keywords, ...withoutKeywords } = baseParams;
        const retry = await axios.get(`${TMDB_BASE}/discover/movie`, {
          params: withoutKeywords,
        });
        if ((retry.data.results || []).length > (data.results || []).length) {
          data = retry.data;
        }
      }

      // Fallback 2: if AND genres were too strict, broaden genres to OR ("|") while keeping personIds
      if ((data.results || []).length < 4 && (parsed.genreIds?.length || 0) > 1) {
        const { with_keywords, ...orGenreParams } = baseParams;
        orGenreParams.with_genres = parsed.genreIds.join("|");
        const retryOr = await axios.get(`${TMDB_BASE}/discover/movie`, {
          params: orGenreParams,
        });
        if ((retryOr.data.results || []).length > (data.results || []).length) {
          data = retryOr.data;
        }
      }

      rawMovies = (data.results || []).filter((m) => m.poster_path);
    }

    // Fallback 3: direct TMDB search when Discover has < 4 matches and no person filter was locked
    if (rawMovies.length < 4 && personIds.length === 0) {
      const searchTerm = parsed.fallbackQuery || prompt;
      const { data: searchData } = await axios.get(`${TMDB_BASE}/search/movie`, {
        params: {
          api_key: TMDB_API_KEY,
          query: searchTerm,
          include_adult: false,
        },
      });
      const searched = (searchData.results || []).filter((m) => m.poster_path);
      const seen = new Set(rawMovies.map((m) => m.id));
      rawMovies = [...rawMovies, ...searched.filter((m) => !seen.has(m.id))];
    }

    const movies = await enrichWithProviders(
      rawMovies.slice(0, 15),
      TMDB_API_KEY
    );

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({
      movies,
      tags: [...new Set(summaryTags)].slice(0, 5),
      engine,
    });
  } catch (error) {
    console.error("Vibe search error:", error.response?.data || error.message);
    return res.status(502).json({ error: "Failed to run vibe search." });
  }
}