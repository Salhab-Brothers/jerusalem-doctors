/** Where sign-in may send a person on: a page of this site, and never the sign-in itself.
 *  The address comes from a query string anyone can write, so anything that is not
 *  plainly a path on this origin is refused (an open redirect would turn the login
 *  into a way to send people to another site after they have just trusted this one). */

const BASE = "http://same-origin.invalid";
/** Pages and routes that make no sense as a destination after signing in. */
const BLOCKED = ["/login", "/verify", "/signup", "/api", "/_next"];
const MAX_LENGTH = 300;

export function safeNext(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  // Backslashes, controls and spaces: the URL parser would quietly turn some of them into a slash.
  if (/[\\\u0000-\u0020\u007F]/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  if (BLOCKED.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"))) return null;
  return url.pathname + url.search;
}
