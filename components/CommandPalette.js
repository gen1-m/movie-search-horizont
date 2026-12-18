import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";

const RECENT_STORAGE_KEY = "horizont_recent_jumps";

const QUICK_ACTIONS = [
  {
    type: "action",
    id: "home",
    title: "Tonight's Shortlist",
    subtitle: "Filter by DE streaming & runtime",
    href: "/",
  },
  {
    type: "action",
    id: "collaborations",
    title: "Collaborations Engine",
    subtitle: "Intersect two or more actors & directors",
    href: "/collaborations",
  },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recentItems, setRecentItems] = useState([]);
  const [results, setResults] = useState(QUICK_ACTIONS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const router = useRouter();
  const itemRefs = useRef([]);

  /* Hydrate recent jumps from localStorage on mount */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentItems(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const recordSelection = (item) => {
    if (!item?.href || item.type === "action") return;
    setRecentItems((prev) => {
      const next = [
        item,
        ...prev.filter((existing) => existing.href !== item.href),
      ].slice(0, 5);
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const clearRecentItems = () => {
    setRecentItems([]);
    setActiveIndex(0);
    try {
      window.localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectItem = (item) => {
    if (!item?.href) return;
    recordSelection(item);
    router.push(item.href);
    setOpen(false);
  };

  /* Global Cmd+K / Ctrl+K / "/" Shortcut */
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        document.activeElement?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "/" && !isTyping && !open) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeIndex, open]);

  /* Auto-focus input & reset state on open */
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  /* Close palette on route navigation */
  useEffect(() => {
    const handleRouteChange = () => setOpen(false);
    router.events.on("routeChangeStart", handleRouteChange);
    return () => router.events.off("routeChangeStart", handleRouteChange);
  }, [router.events]);

  /* Debounced multi-search */
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();

    if (!trimmed) {
      setResults([...recentItems, ...QUICK_ACTIONS]);
      setActiveIndex(0);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await axios.get("/api/command-search", {
          params: { q: trimmed },
        });
        const items = (res.data.results || []).map((item) => {
          if (item.type === "person") {
            return { ...item, href: `/person/${item.id}` };
          }
          if (item.type === "tv") {
            return { ...item, href: item.href || `/tv/${item.id}` };
          }
          if (item.type === "movie") {
            return { ...item, href: item.href || `/movie/${item.id}` };
          }
          return item;
        });
        setResults(items);
        setActiveIndex(0);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, open, recentItems]);

  /* Prefetch highlighted route for instant transitions */
  useEffect(() => {
    const activeItem = results[activeIndex];
    if (open && activeItem?.href) {
      router.prefetch(activeItem.href);
    }
  }, [activeIndex, results, open, router]);

  const handleKeyDown = (e) => {
    if (results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleSelectItem(results[activeIndex]);
    }
  };

  if (!open) return null;

  const showingRecent = !query.trim() && recentItems.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-black/80 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-md bg-neutral-950 border border-amber-200/40 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-neutral-800">
          <svg
            className="w-4 h-4 text-yellow-400 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M17 11A6 6 0 105 11a6 6 0 0012 0z"
            />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to movie, TV show, actor, or director..."
            className="w-full bg-transparent text-sm text-white placeholder-neutral-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400 bg-neutral-900 border border-neutral-700 rounded-sm">
            ESC
          </kbd>
        </div>

        {/* Recent Jumps Header */}
        {showingRecent && (
          <div className="px-4 py-1.5 bg-neutral-900/70 border-b border-neutral-900 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
              Recent
            </span>
            <button
              type="button"
              onClick={clearRecentItems}
              className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 hover:text-amber-200 transition"
            >
              Clear
            </button>
          </div>
        )}

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto divide-y divide-neutral-900">
          {loading ? (
            <div className="px-4 py-8 text-center text-xs uppercase tracking-widest text-neutral-400">
              Searching TMDB...
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-neutral-400">
              No movies, TV shows, or people matched &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  key={`${item.type}-${item.id}-${idx}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectItem(item)}
                  className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition ${
                    isSelected
                      ? "bg-purple-950/90 text-white"
                      : "bg-neutral-950 text-neutral-200 hover:bg-neutral-900"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-8 h-11 object-cover rounded-sm bg-neutral-900 border border-neutral-800 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-11 rounded-sm bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs font-bold text-amber-200 shrink-0">
                        {item.type === "person"
                          ? "P"
                          : item.type === "tv"
                            ? "TV"
                            : "→"}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-neutral-400 truncate">
                        {item.subtitle}
                        {item.type === "person" && " · View Filmography"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.rating && item.rating !== "0.0" && (
                      <span className="text-xs font-bold text-yellow-400">
                        ★ {item.rating}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-sm bg-neutral-900 border border-neutral-700 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                      {item.type}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div className="px-4 py-2 bg-neutral-900 border-t border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
          <span>
            <strong className="text-neutral-200">↑↓</strong> Navigate &middot;{" "}
            <strong className="text-neutral-200">↵</strong> Open
          </span>
          <span>
            Shortcut: <strong className="text-amber-200">⌘K</strong> or{" "}
            <strong className="text-amber-200">/</strong>
          </span>
        </div>
      </div>
    </div>
  );
}