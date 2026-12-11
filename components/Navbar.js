import Link from "next/link";
import Image from "next/image";
import SearchBar from "@/components/SearchBar";

export default function Navbar() {
  return (
    <nav className="bg-purple-950 p-4">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold font-neue text-neutral-100 tracking-widest"
        >
          <span className="text-2xl md:text-3xl">
            Horizont<span className="text-yellow-500">Movies</span>
          </span>
          <Image alt="Horizont Movies icon" src="/movie_icon.png" width={35} height={35} />
        </Link>

        <SearchBar />
      </div>
    </nav>
  );
}