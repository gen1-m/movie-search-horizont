import { createContext, useContext, useEffect, useState } from "react";
import {
  getFromLocalStorage,
  saveToLocalStorage,
} from "@/components/utils/LocalStorageUtils";

const FavoritesContext = createContext(null);
const SHORTCODE_KEY = "horizont_shortlist_code";

export function FavoritesProvider({ children }) {
  const [favorites, setFavorites] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [shortlistCode, setShortlistCode] = useState("");

  useEffect(() => {
    setFavorites(getFromLocalStorage());
    const savedCode = window.localStorage.getItem(SHORTCODE_KEY) || "";
    setShortlistCode(savedCode);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveToLocalStorage(favorites);
  }, [favorites, hydrated]);

  const addFavorite = (movie) => {
    setFavorites((prev) => {
      if (prev.some((fav) => fav.imdbID === movie.imdbID)) return prev;
      return [...prev, movie];
    });
  };

  const removeFavorite = (movieId) => {
    setFavorites((prev) => prev.filter((fav) => fav.imdbID !== movieId));
  };

  const isFavorite = (movieId) =>
    favorites.some((fav) => fav.imdbID === movieId);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        shortlistCode,
        addFavorite,
        removeFavorite,
        isFavorite,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error("useFavorites must be used inside FavoritesProvider");
  }
  return ctx;
}