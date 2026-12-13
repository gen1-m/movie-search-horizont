import Link from "next/link";
import Image from "next/image";
import SearchBar from "@/components/SearchBar";

export default function Navbar() {
  return (
    <header className="sticky top-0 z-40 bg-purple-950 border-b border-amber-200/25">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="group flex items-center gap-2.5 font-neue text-white tracking-widest"
          >
            <div className="p-1.5 rounded-md bg-neutral-950 border border-amber-200/40 group-hover:border-yellow-400 transition">
              <Image
                alt="Horizont Movies icon"
                src="/movie_icon.png"
                width={28}
                height={28}
              />
            </div>
            <span className="text-2xl sm:text-3xl leading-none">
              Horizont<span className="text-yellow-400">Movies</span>
            </span>
          </Link>

          <Link
            href="/collaborations"
            className="text-xs font-bold uppercase tracking-widest text-amber-200 hover:text-yellow-400 transition"
          >
            Collaborations
          </Link>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new KeyboardEvent("keydown", { key: "k", ctrlKey: true }),
              )
            }
            aria-label="Open search palette"
            className="group flex items-center h-9 px-2.5 rounded-md bg-neutral-950 border border-neutral-800 hover:border-amber-200/60 text-neutral-400 hover:text-white transition-all duration-200 overflow-hidden"
          >
            <svg
              className="w-4 h-4 text-amber-200 shrink-0"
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
            <span className="max-w-0 opacity-0 group-hover:max-w-[180px] group-hover:opacity-100 group-hover:ml-2.5 whitespace-nowrap text-xs text-neutral-300 transition-all duration-200">
              Click to search{" "}
              <kbd className="ml-1 text-[10px] text-amber-200">⌘K</kbd>
            </span>
          </button>
        </div>

        {/* <SearchBar /> */}
      </div>
    </header>
  );
}
