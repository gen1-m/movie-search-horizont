import { useEffect, useState } from "react";
import Head from "next/head";
import axios from "axios";
import MovieCard from "@/components/MovieCard";
import { useFavorites } from "@/context/FavoritesContext";
import { useRouter } from "next/router";

const PRESETS = [
  {
    label: "Denis Villeneuve × Roger Deakins",
    people: [
      { id: "137427", name: "Denis Villeneuve", department: "Directing" },
      { id: "151", name: "Roger Deakins", department: "Camera" },
    ],
  },
  {
    label: "Cillian Murphy × Emily Blunt",
    people: [
      { id: "2037", name: "Cillian Murphy", department: "Acting" },
      { id: "5081", name: "Emily Blunt", department: "Acting" },
    ],
  },
  {
    label: "Martin Scorsese × Leonardo DiCaprio",
    people: [
      { id: "1032", name: "Martin Scorsese", department: "Directing" },
      { id: "6193", name: "Leonardo DiCaprio", department: "Acting" },
    ],
  },
];

export default function CollaborationsPage() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [selectedPeople, setSelectedPeople] = useState(PRESETS[0].people);
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addFavorite, removeFavorite, isFavorite } = useFavorites();
  const router = useRouter();

  useEffect(() => {
  if (!router.isReady) return;
  const { personId, personName, dept } = router.query;
  if (personId && personName) {
    setSelectedPeople([
      {
        id: String(personId),
        name: String(personName),
        department: String(dept || "Film"),
      },
    ]);
  }
}, [router.isReady, router.query]);

  /* Debounced person search */
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get("/api/collaborations", {
          params: { personQuery: trimmed },
        });
        setSuggestions(res.data.people || []);
      } catch (error) {
        console.error(error);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  /* Compute set intersection whenever 2+ people are selected */
  useEffect(() => {
    if (selectedPeople.length < 2) {
      setMovies([]);
      return;
    }

    const fetchIntersection = async () => {
      setLoading(true);
      try {
        const res = await axios.get("/api/collaborations", {
          params: {
            personIds: selectedPeople.map((p) => p.id).join(","),
          },
        });
        setMovies(res.data.movies || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchIntersection();
  }, [selectedPeople]);

  const addPerson = (person) => {
    if (!selectedPeople.some((p) => p.id === person.id)) {
      setSelectedPeople((prev) => [...prev, person]);
    }
    setQuery("");
    setSuggestions([]);
  };

  const removePerson = (id) => {
    setSelectedPeople((prev) => prev.filter((p) => p.id !== id));
  };

  const formatRoles = (movie) => {
    if (!movie.roleBreakdown) return "";
    return movie.roleBreakdown
      .map((rb) => {
        const person = selectedPeople.find((p) => p.id === rb.personId);
        return `${person?.name.split(" ").pop()}: ${rb.roles}`;
      })
      .join(" · ");
  };

  return (
    <>
      <Head>
        <title>Collaborations &amp; Intersections | Horizont Movies</title>
      </Head>

      <div className="py-10 px-4 sm:px-6 max-w-7xl mx-auto">
        <div className="pb-6 mb-8 border-b border-neutral-800">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-200">
            Credit Set-Intersection Engine
          </span>
          <h1 className="text-4xl sm:text-5xl font-neue tracking-wider text-white mt-0.5">
            Collaborations
          </h1>
          <p className="text-neutral-400 text-sm mt-1">
            Combine two or more actors, directors, or cinematographers to find every film they made together.
          </p>
        </div>

        {/* Presets & Search Builder */}
        <div className="p-5 rounded-md bg-neutral-900 border border-neutral-800 space-y-5 mb-8">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-400 mr-1">
              Quick Pairs:
            </span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setSelectedPeople(preset.people)}
                className="px-3 py-1 rounded-sm bg-neutral-950 border border-neutral-800 text-xs font-semibold text-amber-200 hover:border-yellow-400 hover:text-yellow-400 transition"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Selected People Chips */}
          <div className="flex flex-wrap items-center gap-2">
            {selectedPeople.map((person) => (
              <span
                key={person.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-sm bg-purple-950 border border-amber-200/40 text-sm font-semibold text-white"
              >
                <span>{person.name}</span>
                <span className="text-[11px] uppercase tracking-wider text-amber-200">
                  {person.department}
                </span>
                <button
                  type="button"
                  onClick={() => removePerson(person.id)}
                  aria-label={`Remove ${person.name}`}
                  className="text-neutral-300 hover:text-yellow-400 font-bold"
                >
                  &times;
                </button>
              </span>
            ))}
          </div>

          {/* Add Person Input */}
          <div className="relative max-w-md">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Add actor, director, or DP (e.g. Greta Gerwig)..."
              className="w-full rounded-md bg-neutral-950 border border-neutral-700 px-3.5 py-2 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-yellow-400"
            />
            {suggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 rounded-md bg-neutral-950 border border-neutral-700 z-20 divide-y divide-neutral-800">
                {suggestions.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => addPerson(person)}
                    className="w-full px-3.5 py-2.5 text-left flex items-center justify-between hover:bg-purple-950 transition"
                  >
                    <span className="text-sm font-semibold text-white">
                      {person.name}
                    </span>
                    <span className="text-xs uppercase tracking-wider text-amber-200">
                      {person.department}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Intersection Results */}
        {selectedPeople.length < 2 ? (
          <p className="text-center text-neutral-400 py-12">
            Select at least two people above to compute their shared filmography.
          </p>
        ) : loading ? (
          <p className="text-center text-neutral-400 py-12">
            Intersecting credits...
          </p>
        ) : movies.length === 0 ? (
          <div className="text-center py-16 rounded-md bg-neutral-900 border border-neutral-800">
            <p className="text-white font-semibold">
              No shared feature films found for this combination.
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-200 mb-4">
              {movies.length} Shared Film{movies.length === 1 ? "" : "s"} Found
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
              {movies.map((movie) => (
                <MovieCard
                  key={movie.imdbID}
                  movie={movie}
                  subtitle={formatRoles(movie)}
                  addFavorite={addFavorite}
                  removeFavorite={removeFavorite}
                  isFavorite={isFavorite(movie.imdbID)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}