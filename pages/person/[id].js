import { useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import axios from "axios";
import MovieCard from "@/components/MovieCard";
import { useFavorites } from "@/context/FavoritesContext";
import { TMDB_BASE, TMDB_IMG, enrichWithProviders } from "@/lib/tmdb";

export async function getServerSideProps({ params }) {
  const id = params?.id;
  const apiKey = process.env.TMDB_API_KEY;

  if (!apiKey || !id || !/^\d+$/.test(String(id))) {
    return { notFound: true };
  }

  try {
    const { data } = await axios.get(`${TMDB_BASE}/person/${id}`, {
      params: {
        api_key: apiKey,
        append_to_response: "movie_credits",
      },
    });

    const castRaw = data.movie_credits?.cast || [];
    const crewRaw = data.movie_credits?.crew || [];
    const directedRaw = crewRaw.filter((c) => c.job === "Director");

    const byId = new Map();

    for (const m of directedRaw) {
      if (!m.poster_path) continue;
      byId.set(m.id, {
        ...m,
        roles: ["Director"],
      });
    }

    for (const m of castRaw) {
      if (!m.poster_path) continue;
      if (byId.has(m.id)) {
        const existing = byId.get(m.id);
        if (!existing.roles.includes("Cast")) existing.roles.push("Cast");
      } else {
        byId.set(m.id, {
          ...m,
          roles: ["Cast"],
        });
      }
    }

    const sortedMovies = Array.from(byId.values())
      .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))
      .slice(0, 20);

    const enriched = await enrichWithProviders(sortedMovies, apiKey);
    const movies = enriched.map((movie, idx) => ({
      ...movie,
      roles: sortedMovies[idx].roles,
    }));

    return {
      props: {
        person: {
          id: String(data.id),
          name: data.name || "Unknown",
          department: data.known_for_department || "Acting",
          biography: data.biography || "",
          birthday: data.birthday || null,
          placeOfBirth: data.place_of_birth || null,
          profilePath: data.profile_path
            ? `${TMDB_IMG}${data.profile_path}`
            : null,
        },
        movies,
      },
    };
  } catch {
    return { notFound: true };
  }
}

export default function PersonPage({ person, movies }) {
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [bioExpanded, setBioExpanded] = useState(false);

  const hasDirected = useMemo(
    () => movies.some((m) => m.roles.includes("Director")),
    [movies]
  );
  const hasActed = useMemo(
    () => movies.some((m) => m.roles.includes("Cast")),
    [movies]
  );

  const visibleMovies = useMemo(() => {
    if (roleFilter === "DIRECTOR") {
      return movies.filter((m) => m.roles.includes("Director"));
    }
    if (roleFilter === "CAST") {
      return movies.filter((m) => m.roles.includes("Cast"));
    }
    return movies;
  }, [movies, roleFilter]);

  const collabHref = `/collaborations?personId=${encodeURIComponent(
    person.id
  )}&personName=${encodeURIComponent(person.name)}&dept=${encodeURIComponent(
    person.department
  )}`;

  const shortBio =
    person.biography.length > 420 && !bioExpanded
      ? `${person.biography.slice(0, 420).trim()}...`
      : person.biography;

  return (
    <>
      <Head>
        <title>{person.name} — Filmography | Horizont Movies</title>
      </Head>

      <section className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-200 hover:text-yellow-400 transition"
          >
            &larr; Back to Discovery
          </Link>
        </div>

        {/* Editorial Profile Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 rounded-md bg-neutral-900 border border-neutral-800 p-6 sm:p-8 mb-10">
          <div className="md:col-span-3">
            <div className="aspect-[2/3] w-full rounded-md overflow-hidden bg-black border border-amber-200/40 flex items-center justify-center">
              {person.profilePath ? (
                <img
                  src={person.profilePath}
                  alt={person.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl font-neue tracking-widest text-neutral-600">
                  {person.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
          </div>

          <div className="md:col-span-9 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <span className="px-2.5 py-1 rounded-sm bg-purple-950 border border-amber-200/40 text-amber-200">
                  {person.department}
                </span>
                {person.birthday && (
                  <span className="px-2.5 py-1 rounded-sm bg-neutral-950 border border-neutral-800 text-neutral-300">
                    Born {person.birthday}
                  </span>
                )}
                {person.placeOfBirth && (
                  <span className="px-2.5 py-1 rounded-sm bg-neutral-950 border border-neutral-800 text-neutral-400">
                    {person.placeOfBirth}
                  </span>
                )}
              </div>

              <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white leading-none">
                {person.name}
              </h1>

              {person.biography ? (
                <div className="space-y-2">
                  <p className="text-sm sm:text-base text-neutral-300 leading-relaxed whitespace-pre-line">
                    {shortBio}
                  </p>
                  {person.biography.length > 420 && (
                    <button
                      type="button"
                      onClick={() => setBioExpanded((prev) => !prev)}
                      className="text-xs font-bold uppercase tracking-wider text-amber-200 hover:text-yellow-400 transition"
                    >
                      {bioExpanded ? "Show Less" : "Read Full Bio"}
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-neutral-500">
                  No biography available for {person.name}.
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-neutral-800 flex flex-wrap items-center gap-3">
              <Link
                href={collabHref}
                className="px-5 py-2.5 rounded-md bg-yellow-400 text-neutral-950 text-xs font-bold uppercase tracking-wider hover:bg-amber-200 transition active:scale-95"
              >
                Find Collaborators &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* Filmography Header & Role Filter */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 mb-6 border-b border-neutral-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
              Notable Credits (DE Streaming)
            </span>
            <h2 className="text-3xl sm:text-4xl font-neue tracking-wider text-white mt-0.5">
              Filmography ({visibleMovies.length})
            </h2>
          </div>

          {hasDirected && hasActed && (
            <div className="flex items-center gap-2">
              {[
                { key: "ALL", label: "All" },
                { key: "DIRECTOR", label: "Directed" },
                { key: "CAST", label: "Acted" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRoleFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-bold uppercase tracking-wider border transition ${
                    roleFilter === tab.key
                      ? "bg-yellow-400 border-yellow-400 text-neutral-950"
                      : "bg-neutral-900 border-neutral-700 text-neutral-300 hover:border-amber-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleMovies.length === 0 ? (
          <div className="text-center py-16 rounded-md bg-neutral-900 border border-neutral-800">
            <p className="text-neutral-400 text-sm">
              No movie credits found for this filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {visibleMovies.map((movie) => (
              <MovieCard
                key={movie.imdbID}
                movie={movie}
                addFavorite={addFavorite}
                removeFavorite={removeFavorite}
                isFavorite={isFavorite(movie.imdbID)}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}