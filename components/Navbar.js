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
        </div>

        <SearchBar />
      </div>
    </header>
  );
}
