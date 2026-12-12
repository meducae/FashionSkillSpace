/** Route params may arrive percent-encoded; a malformed sequence is simply not a Folio. */
export function decodeHandle(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}
