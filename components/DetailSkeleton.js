export default function DetailSkeleton() {
  return (
    <div className="space-y-12 animate-pulse">
      {/* Hero Card Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 rounded-md bg-neutral-900 border border-neutral-800 p-6 sm:p-8">
        {/* Poster */}
        <div className="md:col-span-4">
          <div className="aspect-[2/3] w-full rounded-md bg-neutral-800" />
        </div>

        {/* Details */}
        <div className="md:col-span-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            {/* Spec badges */}
            <div className="flex flex-wrap gap-2">
              <div className="h-6 w-24 rounded-sm bg-neutral-800" />
              <div className="h-6 w-14 rounded-sm bg-neutral-800" />
              <div className="h-6 w-20 rounded-sm bg-neutral-800" />
              <div className="h-6 w-12 rounded-sm bg-neutral-800" />
            </div>

            {/* Title & tagline */}
            <div className="space-y-2">
              <div className="h-10 w-3/4 rounded-sm bg-neutral-800" />
              <div className="h-4 w-1/2 rounded-sm bg-neutral-800/70" />
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-1.5">
              <div className="h-6 w-16 rounded-sm bg-neutral-800" />
              <div className="h-6 w-20 rounded-sm bg-neutral-800" />
              <div className="h-6 w-14 rounded-sm bg-neutral-800" />
            </div>

            {/* Provider bar */}
            <div className="h-12 w-full rounded-sm bg-neutral-950 border border-neutral-800" />

            {/* Synopsis */}
            <div className="space-y-2 pt-1">
              <div className="h-4 w-full rounded-sm bg-neutral-800/80" />
              <div className="h-4 w-full rounded-sm bg-neutral-800/80" />
              <div className="h-4 w-2/3 rounded-sm bg-neutral-800/80" />
            </div>

            {/* Credits grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-800">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="h-3 w-16 rounded-sm bg-neutral-800/70" />
                  <div className="h-4 w-3/4 rounded-sm bg-neutral-800" />
                </div>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pt-4 border-t border-neutral-800">
            <div className="h-10 w-36 rounded-md bg-neutral-800" />
            <div className="h-10 w-40 rounded-md bg-neutral-800" />
          </div>
        </div>
      </div>

      {/* Recommendations Rail Skeleton */}
      <div className="space-y-4 pt-6 border-t border-neutral-800">
        <div className="h-8 w-44 rounded-sm bg-neutral-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-md overflow-hidden bg-neutral-900 border border-neutral-800"
            >
              <div className="aspect-[2/3] bg-neutral-800 border-b border-neutral-800" />
              <div className="p-3.5 space-y-2">
                <div className="h-3.5 bg-neutral-800 rounded-sm w-4/5" />
                <div className="h-3 bg-neutral-800 rounded-sm w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}