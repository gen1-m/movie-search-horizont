import { DOC_GENRES, MOVIE_GENRES, TV_GENRES } from "@/constants/genres";

export const SLOT_ROW_HEIGHT = 196;

export function getGenresForType(type) {
  if (type === "tv") return TV_GENRES;
  if (type === "documentary") return DOC_GENRES;
  return MOVIE_GENRES;
}

export function shuffle(items = []) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildReel(pool, winnerItem) {
  const repeated = [];
  const loops = Math.max(3, Math.ceil(36 / pool.length));
  for (let i = 0; i < loops; i += 1) {
    for (const item of pool) {
      repeated.push(item);
    }
  }
  const targetIndex = repeated.length;
  repeated.push(winnerItem);
  return { strip: repeated, targetIndex };
}