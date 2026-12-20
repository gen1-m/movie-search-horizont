import Link from "next/link";
import { useEffect } from "react";

export default function PickRouletteModal({
  pick,
  sourceLabel,
  onClose,
  onSpinAgain,
  canSpinAgain,
}) {
  useEffect(() => {
    if (!pick) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pick, onClose]);

  if (!pick) return null;

  const isTV = pick.mediaType === "tv";
  const detailHref = isTV ? `/tv/${pick.imdbID}` : `/movie/${pick.imdbID}`;
  const posterSrc =
    pick.Poster && pick.Poster !== "N/A" ? pick.Poster : "/movie_icon.png";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-md bg-neutral-950 border border-amber-200/50 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3 bg-purple-950 border-b border-amber-200/25 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200">
            Tonight&apos;s Pick &middot; {sourceLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            className="text-neutral-300 hover:text-white text-sm font-bold leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-5 flex gap-4">
          <div className="w-28 shrink-0 aspect-[2/3] rounded-sm overflow-hidden bg-black border border-neutral-800">
            <img
              src={posterSrc}
              alt={pick.Title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex flex-col justify-between min-w-0 flex-1">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  {isTV ? "TV Series" : "Movie"}
                </span>
                {pick.imdbRating && pick.imdbRating !== "N/A" && (
                  <span className="px-1.5 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold text-yellow-400">
                    ★ {pick.imdbRating}
                  </span>
                )}
                {pick.Year && pick.Year !== "N/A" && (
                  <span className="text-[11px] font-bold text-neutral-400">
                    {pick.Year}
                  </span>
                )}
              </div>

              <h3 className="text-xl font-neue tracking-wider text-white leading-tight line-clamp-2">
                {pick.Title}
              </h3>

              {pick.providers?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {pick.providers.map((provider) => (
                    <span
                      key={provider}
                      className="px-1.5 py-0.5 rounded-sm bg-purple-950/90 border border-amber-200/30 text-[10px] font-bold uppercase tracking-wider text-amber-200"
                    >
                      {provider}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-4">
              <Link
                href={detailHref}
                onClick={onClose}
                className="px-3.5 py-2 rounded-sm bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
              >
                Open Details &rarr;
              </Link>
              {canSpinAgain && (
                <button
                  type="button"
                  onClick={onSpinAgain}
                  className="px-3.5 py-2 rounded-sm bg-neutral-900 border border-neutral-700 text-xs font-bold uppercase tracking-wider text-neutral-200 hover:border-amber-200/60 hover:text-amber-200 transition active:scale-95"
                >
                  Spin Again
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}