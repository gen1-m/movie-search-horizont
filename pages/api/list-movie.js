import axios from "axios";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p/w500";

function normalizeMovieSummary(m) {
  return {
    imdbID: String(m.id),
    Title: m.title || m.original_title || "Untitled",
    Year: m.release_date ? m.release_date.slice(0, 4) : "N/A",
    Poster: m.poster_path ? `${TMDB_IMG}${m.poster_path}` : "N/A",
    imdbRating: m.vote_average ? m.vote_average.toFixed(1) : "N/A",
  };
}

function normalizeMovieDetails(m) {
  const crew = m.credits?.crew || [];
  const cast = m.credits?.cast || [];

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
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const { search, id, year } = req.query;
  const TMDB_API_KEY = process.env.TMDB_API_KEY;

  if (!TMDB_API_KEY) {
    return res.status(500).json({ error: "Missing TMDB API key." });
  }

  try {
    /* --------- Specific Movie Details ---------- */
    if (id) {
      const { data } = await axios.get(`${TMDB_BASE}/movie/${id}`, {
        params: {
          api_key: TMDB_API_KEY,
          append_to_response: "credits,release_dates",
        },
      });

      return res.status(200).json({ movie: normalizeMovieDetails(data) });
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

      const movies = (data.results || []).map(normalizeMovieSummary);
      return res.status(200).json({ movies });
    }

    /* --------- Landing Page: Trending or Top-Rated by Year ---------- */
    const endpoint = year ? `${TMDB_BASE}/discover/movie` : `${TMDB_BASE}/trending/movie/week`;
    const params = year
      ? {
          api_key: TMDB_API_KEY,
          primary_release_year: year,
          sort_by: "vote_average.desc",
          "vote_count.gte": 100,
          include_adult: false,
        }
      : {
          api_key: TMDB_API_KEY,
        };

    const { data } = await axios.get(endpoint, { params });
    const movies = (data.results || [])
      .filter((m) => m.poster_path)
      .slice(0, 15)
      .map(normalizeMovieSummary);

    return res.status(200).json({ movies });
  } catch (error) {
    const status = error.response?.status || 502;
    console.error("TMDB API error:", error.response?.data || error.message);
    return res.status(status).json({ error: "Failed to fetch data from TMDB." });
  }
}