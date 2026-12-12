/**
 * Time-sortable opaque ids: `<prefix>_<10 chars time base36><12 chars random base36>`.
 * Isomorphic (Web Crypto). OWNER: lead.
 */
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

export function newId(prefix: string): string {
  const time = Date.now().toString(36).padStart(10, "0");
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  let rand = "";
  for (const b of bytes) rand += ALPHABET[b % 36];
  return `${prefix}_${time}${rand}`;
}
