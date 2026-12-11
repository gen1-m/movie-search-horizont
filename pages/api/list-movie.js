import axios from "axios";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const { search, id } = req.query;
  const API_KEY = process.env.API_KEY;

  if (!API_KEY) {
    return res.status(500).json({ error: "Missing OMDb API key." });
  }

  try {
    /* --------- Specific Movie Lookup ---------- */
    if (id) {
      const { data: movie } = await axios.get("https://www.omdbapi.com/", {
        params: { i: id, plot: "full", apikey: API_KEY },
      });

      if (movie.Response === "False") {
        return res.status(404).json({ error: movie.Error || "Movie not found.", movie: null });
      }

      return res.status(200).json({ movie });
    }

    /* --------- Search Query Lookup ---------- */
    const { data: movies } = await axios.get("https://www.omdbapi.com/", {
      params: { s: search?.trim() || "Popular", apikey: API_KEY },
    });

    if (movies.Response === "False") {
      return res.status(200).json({ movies: [] });
    }

    return res.status(200).json({ movies: movies.Search || [] });
  } catch (error) {
    console.error("OMDb API error:", error.message);
    return res.status(502).json({ error: "Failed to fetch data from OMDb." });
  }
}