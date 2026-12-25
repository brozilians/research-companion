/** Only paths inside this site are allowed after signing in, never another address. */
export function safePath(value: unknown, fallback = "/guide"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, "http://site.invalid");
    return url.origin === "http://site.invalid" ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}
