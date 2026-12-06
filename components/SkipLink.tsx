"use client";

// "Skip to content": the first stop for a keyboard or screen-reader user, so the
// tabs above the page do not have to be walked through on every visit. Hidden
// until it is focused. Shown only on the pages named in `onlyOn` while it is
// being tried out on one page.

import { usePathname } from "next/navigation";

export function SkipLink({ target, onlyOn }: { target: string; onlyOn: string }) {
  if (usePathname() !== onlyOn) return null;
  return (
    <a
      href={`#${target}`}
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-fg focus:shadow-lg"
    >
      تخطَّ إلى المحتوى
    </a>
  );
}
