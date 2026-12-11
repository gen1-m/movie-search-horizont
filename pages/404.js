import Head from "next/head";
import Link from "next/link";

export default function Custom404() {
  return (
    <>
      <Head>
        <title>404 · Page Not Found | Horizont Movies</title>
      </Head>
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <div className="rounded-md bg-neutral-900 border border-neutral-800 p-10">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Error 404
          </span>
          <h1 className="text-5xl sm:text-6xl font-neue tracking-wider text-yellow-400 mt-2">
            Reel Not Found
          </h1>
          <p className="text-neutral-300 text-sm sm:text-base mt-3">
            The page or movie you are looking for does not exist or has been moved.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-yellow-400 text-neutral-950 font-bold text-sm px-5 py-2.5 hover:bg-amber-200 transition"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Back to Home</span>
          </Link>
        </div>
      </div>
    </>
  );
}