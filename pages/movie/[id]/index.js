import axios from "axios";
import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import MovieInfoExtended from "@/components/MovieInfoExtended";
import { useFavorites } from "@/context/FavoritesContext";

export default function Info() {
  const router = useRouter();
  const { id } = router.query;
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();

  useEffect(() => {
    if (!router.isReady || !id) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await axios.get("/api/list-movie", { params: { id } });
        setMovie(res.data.movie);
      } catch (error) {
        console.error(error);
        setMovie(null);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [router.isReady, id]);

  return (
    <>
      <Head>
        <title>
          {movie?.Title ? `${movie.Title} | Horizont Movies` : "Horizont Movies"}
        </title>
      </Head>
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10">
        {loading && (
          <p className="text-center text-gray-400">Loading movie details...</p>
        )}
        {!loading && !movie && (
          <p className="text-center text-red-400">Movie not found.</p>
        )}
        {!loading && movie && (
          <MovieInfoExtended
            movie={movie}
            addFavorite={addFavorite}
            removeFavorite={removeFavorite}
            isFavorite={isFavorite(movie.imdbID)}
          />
        )}
      </div>
    </>
  );
}