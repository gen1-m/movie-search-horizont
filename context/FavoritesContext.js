import { createContext, useContext, useEffect, useState } from "react";
import {
  getFromLocalStorage,
  saveToLocalStorage,
} from "@/components/utils/LocalStorageUtils";
import {
  addFavorite as addFavUtil,
  getMediaKey,
  removeFavorite as removeFavUtil,
} from "@/components/utils/FavoriteUtils";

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

  const addFavorite = (item) => {
    setFavorites((prev) => addFavUtil(prev, item));
  };

  const removeFavorite = (itemId, mediaType = "movie") => {
    setFavorites((prev) => removeFavUtil(prev, itemId, mediaType));
  };

  const isFavorite = (itemId, mediaType = "movie") => {
    const key = getMediaKey(itemId, mediaType);
    return favorites.some((fav) => getMediaKey(fav) === key);
  };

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