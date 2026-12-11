export default function Footer() {
  return (
    <footer className="bg-purple-950 border-t border-amber-200/25 py-6 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-neutral-300">
        <p>
          &copy; {new Date().getFullYear()}{" "}
          <span className="text-white font-semibold">Horizont Movies</span>{" "}
          &middot; Built for Horizont Labs.
        </p>
        <a
          href="https://github.com/UncrownedKing1/movie-search-horizont"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md bg-white text-neutral-950 font-semibold py-1.5 px-3.5 hover:bg-amber-200 transition"
        >
          <span>GitHub Project</span>
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>
    </footer>
  );
}