/**
 * Restricts `next` redirect targets to relative application paths only,
 * blocking open-redirect vectors such as `//evil.com`, `/\evil.com`, or `https://...`.
 */
export function sanitizeNextUrl(
  rawNext: string | null | undefined,
  fallback = "/",
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\r\n\t]/.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
