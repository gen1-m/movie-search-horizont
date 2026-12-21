import { FAVORITES_STORAGE_KEY } from "@/constants/storage";

export function saveToLocalStorage(favorites) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.error("Error saving favorites to local storage:", error);
  }
}

export function getFromLocalStorage() {
  if (typeof window === "undefined") return [];
  try {
    const favorites = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return favorites ? JSON.parse(favorites) : [];
  } catch (error) {
    console.error("Error parsing favorites from local storage:", error);
    return [];
  }
}