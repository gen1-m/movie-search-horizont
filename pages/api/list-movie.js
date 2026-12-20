import axios from "axios";
import {
  TMDB_BASE,
  TMDB_IMG,
  normalizeMovieSummary,
  enrichWithProviders,
  fetchDEProviders,
} from "@/lib/tmdb";

function normalizeMovieDetails(m, providers = [], recommendations = []) {
  const crew = m.credits?.crew || [];
  const cast = m.credits?.cast || [];
  const videos = m.videos?.results || [];

  const directors = crew
    .filter((c) => c.job === "Director")
    .map((c) => c.name)
    .join(", ");

  const writers = crew
    .filter((c) => ["Writer", "Screenplay", "Story"].includes(c.job))
    .slice(0, 3)
    .map((c) => c.name)
    .join(", ");

  const actors = cast
    .slice(0, 5)
    .map((c) => c.name)
    .join(", ");

  const usRelease = m.release_dates?.results?.find((r) => r.iso_3166_1 === "US");
  const certification =
    usRelease?.release_dates?.find((d) => d.certification)?.certification || "N/A";

  const youtubeVideos = videos.filter((v) => v.site === "YouTube");
  const trailer =
    youtubeVideos.find((v) => v.type === "Trailer" && v.official) ||
    youtubeVideos.find((v) => v.type === "Trailer") ||
    youtubeVideos.find((v) => v.type === "Teaser");

  return {
    imdbID: String(m.id),
    Title: m.title || m.original_title || "Untitled",
    Year: m.release_date ? m.release_date.slice(0, 4) : "N/A",
    Released: m.release_date || "N/A",
    Rated: certification,
    Runtime: m.runtime ? `${m.runtime} min` : "N/A",
    Genre: m.genres?.map((g) => g.name).join(", ") || "N/A",
    Director: directors || "N/A",
    Writer: writers || "N/A",
    Actors: actors || "N/A",
    Plot: m.overview || "No plot overview available.",
    Language:
      m.spoken_languages?.map((l) => l.english_name).join(", ") || "N/A",
    Country:
      m.production_countries?.map((c) => c.name).join(", ") || "N/A",
    Awards: m.tagline || "N/A",
    Poster: m.poster_path ? `${TMDB_IMG}${m.poster_path}` : "N/A",
    imdbRating: m.vote_average ? m.vote_average.toFixed(1) : "N/A",
    imdbVotes: m.vote_count ? m.vote_count.toLocaleString() : "0",
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    providers,
    recommendations,
  };
}

async function fetchDiscover(type, { currentPage, year, maxRuntime, providers }, apiKey) {
  const params = {
    api_key: apiKey,
    sort_by: year ? "vote_average.desc" : "popularity.desc",
    "vote_count.gte": type === "tv" ? 50 : 100,
    include_adult: false,
    page: currentPage,
    ...(year
      ? type === "tv"
        ? { first_air_date_year: year }
        : { primary_release_year: year }
      : {}),
    ...(maxRuntime ? { "with_runtime.lte": maxRuntime } : {}),
    ...(providers
      ? {
          watch_region: "DE",
          with_watch_providers: providers
            .split(",")
            .map((p) => (p === "9" ? "9|2100" : p))
            .join("|"),
          with_watch_monetization_types: "flatrate|free",
        }
      : {}),
  };

  const { data } = await axios.get(`${TMDB_BASE}/discover/${type}`, { params });
  const results = (data.results || [])
    .filter((item) => item.poster_path)
    .map((item) => ({ ...item, media_type: type }));

  return {
    results,
    totalPages: data.total_pages || 1,
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const {
    search,
    id,
    year,
    maxRuntime,
    providers,
    mediaType = "movie",
    page = "1",
  } = req.query;
  const TMDB_API_KEY = process.env.TMDB_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  try {
    /* --------- Specific Movie Details ---------- */
    if (id) {
      const [{ data }, deProviders] = await Promise.all([
        axios.get(`${TMDB_BASE}/movie/${id}`, {
          params: {
            api_key: TMDB_API_KEY,
            append_to_response: "credits,release_dates,videos,recommendations",
          },
        }),
        fetchDEProviders(id, TMDB_API_KEY, null),
      ]);

      const rawRecs = (data.recommendations?.results || [])
        .filter((m) => m.poster_path)
        .slice(0, 5);
      const recommendations = await enrichWithProviders(rawRecs, TMDB_API_KEY);

      res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
      return res
        .status(200)
        .json({ movie: normalizeMovieDetails(data, deProviders, recommendations) });
    }

    /* --------- Search Query ---------- */
    if (search?.trim()) {
      const { data } = await axios.get(`${TMDB_BASE}/search/movie`, {
        params: {
          api_key: TMDB_API_KEY,
          query: search.trim(),
          include_adult: false,
        },
      });

      const movies = (data.results || []).map((m) => normalizeMovieSummary(m));
      return res.status(200).json({ movies });
    }

    /* --------- Discover / Trending with Constraints ---------- */
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const hasConstraints = Boolean(year || maxRuntime || providers);
    const resolvedType = ["all", "movie", "tv"].includes(mediaType)
      ? mediaType
      : "movie";

    let rawItems = [];
    let hasMore = false;

    if (hasConstraints) {
      if (resolvedType === "all") {
        const [movieRes, tvRes] = await Promise.all([
          fetchDiscover("movie", { currentPage, year, maxRuntime, providers }, TMDB_API_KEY),
          fetchDiscover("tv", { currentPage, year, maxRuntime, providers }, TMDB_API_KEY),
        ]);

        const maxLen = Math.max(movieRes.results.length, tvRes.results.length);
        for (let i = 0; i < maxLen; i++) {
          if (movieRes.results[i]) rawItems.push(movieRes.results[i]);
          if (tvRes.results[i]) rawItems.push(tvRes.results[i]);
        }
        hasMore =
          currentPage < Math.max(movieRes.totalPages, tvRes.totalPages);
      } else {
        const discoverRes = await fetchDiscover(
          resolvedType,
          { currentPage, year, maxRuntime, providers },
          TMDB_API_KEY
        );
        rawItems = discoverRes.results;
        hasMore = currentPage < discoverRes.totalPages;
      }
    } else {
      const { data } = await axios.get(
        `${TMDB_BASE}/trending/${resolvedType}/week`,
        {
          params: {
            api_key: TMDB_API_KEY,
            page: currentPage,
          },
        }
      );

      rawItems = (data.results || [])
        .filter(
          (item) =>
            item.poster_path &&
            (resolvedType !== "all" ||
              item.media_type === "movie" ||
              item.media_type === "tv")
        )
        .map((item) => ({
          ...item,
          media_type: resolvedType === "all" ? item.media_type : resolvedType,
        }));
      hasMore = currentPage < (data.total_pages || 1);
    }

    const movies = await enrichWithProviders(rawItems, TMDB_API_KEY);

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=1800");
    return res.status(200).json({ movies, hasMore });
  } catch (error) {
    const status = error.response?.status || 502;
    console.error("TMDB API error:", error.response?.data || error.message);
    return res.status(status).json({ error: "Failed to fetch data from TMDB." });
  }
}