export default function RootLoading() {
  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading page content"
    >
      <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="h-24 w-full max-w-2xl animate-pulse rounded-xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-44 animate-pulse rounded-xl bg-muted/70" />
        ))}
      </div>
    </div>
  );
}
