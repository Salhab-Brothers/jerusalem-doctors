// What a page shows while its data loads (the loading.tsx of /dashboard and
// /profile): the page's own frame, so the content that arrives does not move
// it. The pulse is off for visitors who asked for less motion.

export function PageSkeleton({ blocks, narrow = false }: { blocks: number; narrow?: boolean }) {
  return (
    <main
      aria-busy="true"
      className={`mx-auto flex w-full flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12 ${narrow ? "max-w-2xl" : "max-w-5xl"}`}
    >
      <p role="status" className="sr-only">
        جارٍ التحميل
      </p>
      <div aria-hidden="true" className="mx-auto h-8 w-56 rounded-md bg-foreground/10 motion-safe:animate-pulse" />
      {Array.from({ length: blocks }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="h-28 rounded-lg border border-line bg-surface motion-safe:animate-pulse"
        />
      ))}
    </main>
  );
}
