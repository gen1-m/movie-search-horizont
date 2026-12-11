export default function Footer() {
  return (
    <footer className="bg-purple-950 py-6 mt-auto">
      <div className="container mx-auto px-4 flex flex-wrap items-center justify-center gap-3 text-gray-400 text-sm">
        <span>
          &copy; {new Date().getFullYear()} Movie Search Website for Horizont Labs. All rights reserved.
        </span>
        <a
          href="https://github.com/UncrownedKing1/movie-search-horizont"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded bg-purple-300 text-gray-800 font-medium py-1 px-2.5 hover:bg-purple-200 transition"
        >
          GitHub Project
        </a>
      </div>
    </footer>
  );
}