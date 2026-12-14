/**
 * Dev-only file server for the launch film's production folder (film/**: real captures, engine plates, data), so the
 * composition page can load them. OWNER: atelier-film (D-film-1). Read-only, confined to film/, GET only.
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(process.cwd(), "film");
const TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".json": "application/json", ".txt": "text/plain; charset=utf-8",
};

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") return new Response("Not found", { status: 404 });
  const { path: parts } = await params;
  const file = path.resolve(ROOT, ...parts.map((p) => decodeURIComponent(p)));
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(ROOT + path.sep) || parts.some((p) => p.startsWith("."))) return new Response("Not found", { status: 404 });
  try {
    if (!(await stat(file)).isFile()) return new Response("Not found", { status: 404 });
    return new Response(new Uint8Array(await readFile(file)), {
      headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
