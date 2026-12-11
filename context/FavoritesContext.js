import { createContext, useContext, useEffect, useState } from "react";
import { addFavorite, removeFavorite } from "@/components/utils/FavoriteUtils";
import {
  getFromLocalStorage,
  saveToLocalStorage,
} from "@/components/utils/LocalStorageUtils";

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    setFavorites(getFromLocalStorage());
  }, []);

  const handleAddFavorite = (movie) => {
    const updated = addFavorite(favorites, movie);
    setFavorites(updated);
    saveToLocalStorage(updated);
  };

  const handleRemoveFavorite = (imdbID) => {
    const updated = removeFavorite(favorites, imdbID);
    setFavorites(updated);
    saveToLocalStorage(updated);
  };

  const isFavorite = (imdbID) =>
    favorites.some((fav) => fav.imdbID === imdbID);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        addFavorite: handleAddFavorite,
        removeFavorite: handleRemoveFavorite,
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
    throw new Error("useFavorites must be used inside a FavoritesProvider");
  }
  return ctx;
}