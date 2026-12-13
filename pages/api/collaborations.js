import axios from "axios";
import { TMDB_BASE, TMDB_IMG, enrichWithProviders } from "@/lib/tmdb";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const { personQuery, personIds } = req.query;
  const TMDB_API_KEY = process.env.TMDB_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  try {
    /* --------- 1. Search People for Selection ---------- */
    if (personQuery?.trim()) {
      const { data } = await axios.get(`${TMDB_BASE}/search/person`, {
        params: {
          api_key: TMDB_API_KEY,
          query: personQuery.trim(),
          include_adult: false,
        },
      });

      const people = (data.results || []).slice(0, 6).map((p) => ({
        id: String(p.id),
        name: p.name,
        department: p.known_for_department || "Film",
        profile: p.profile_path ? `${TMDB_IMG}${p.profile_path}` : null,
      }));

      return res.status(200).json({ people });
    }

    /* --------- 2. Compute Set Intersection Across Person Credits ---------- */
    const ids = (personIds || "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => /^\d+$/.test(id));

    if (ids.length < 2) {
      return res.status(400).json({ error: "Select at least two people." });
    }

    const creditResponses = await Promise.all(
      ids.map((id) =>
        axios.get(`${TMDB_BASE}/person/${id}/movie_credits`, {
          params: { api_key: TMDB_API_KEY },
        })
      )
    );

    // Map<movieId, { movie, rolesByPerson: Map<personId, Set<role>> }>
    const perPersonMaps = creditResponses.map(({ data }, idx) => {
      const personId = ids[idx];
      const map = new Map();

      for (const c of data.cast || []) {
        if (!map.has(c.id)) map.set(c.id, { movie: c, roles: new Set() });
        map.get(c.id).roles.add(c.character ? `Cast (${c.character})` : "Cast");
      }

      for (const c of data.crew || []) {
        if (!map.has(c.id)) map.set(c.id, { movie: c, roles: new Set() });
        map.get(c.id).roles.add(c.job || "Crew");
      }

      return { personId, map };
    });

    // Intersect keys starting from the first person's movie set
    const [first, ...rest] = perPersonMaps;
    const sharedEntries = [];

    for (const [movieId, entry] of first.map.entries()) {
      if (rest.every((other) => other.map.has(movieId))) {
        const roleBreakdown = perPersonMaps.map((p) => ({
          personId: p.personId,
          roles: [...p.map.get(movieId).roles].slice(0, 2).join(", "),
        }));

        sharedEntries.push({
          rawMovie: entry.movie,
          roleBreakdown,
        });
      }
    }

    // Sort by popularity/vote_average and enrich with DE streaming providers
    sharedEntries.sort(
      (a, b) => (b.rawMovie.vote_count || 0) - (a.rawMovie.vote_count || 0)
    );

    const enriched = await enrichWithProviders(
      sharedEntries.map((e) => e.rawMovie),
      TMDB_API_KEY
    );

    const collaborations = enriched.map((movie, idx) => ({
      ...movie,
      roleBreakdown: sharedEntries[idx].roleBreakdown,
    }));

    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json({ movies: collaborations });
  } catch (error) {
    console.error("Collaborations API error:", error.message);
    return res.status(502).json({ error: "Failed to compute collaborations." });
  }
}