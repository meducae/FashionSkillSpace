#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film): export the REAL design states the capture run created (spec + per-region
 * fabrics, exactly as saved in each version) from the disposable data copy, read-only, to film/data/designs.json.
 * The engine plates render these states, so every 3D garment in the film is a saved version of a real piece.
 *
 *   node scripts/film-export-designs.mjs <path to atelier.sqlite of the copy>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Database from "better-sqlite3";

const [dbPath] = process.argv.slice(2);
if (!dbPath) throw new Error("usage: node scripts/film-export-designs.mjs <atelier.sqlite>");
const db = new Database(dbPath, { readonly: true, fileMustExist: true });
const capture = JSON.parse(readFileSync("film/captures/state.json", "utf8"));
const designId = (url) => decodeURIComponent(url.split("/atelier/")[1].split(/[?#]/)[0]);
const pieces = {
  chapan: designId(capture.studioUrl),
  jacket: designId(capture.jacketStudioUrl),
  ...Object.fromEntries(Object.entries(capture.pieces ?? {}).map(([k, url]) => [k, designId(url)])),
};
const out = {};
for (const [key, id] of Object.entries(pieces)) {
  const design = db.prepare("select id, title, category, project_id from designs where id = ?").get(id);
  const versions = db.prepare("select id, number, state, note, origin, ai_run_id, created_at from versions where design_id = ? order by number").all(id);
  for (const v of versions) {
    const state = JSON.parse(v.state);
    out[`${key}V${v.number}`] = { designId: id, title: design.title, project: design.project_id, version: v.number, versionId: v.id,
      note: v.note, origin: v.origin, aiRunId: v.ai_run_id, createdAt: v.created_at, state };
  }
}
mkdirSync("film/data", { recursive: true });
writeFileSync("film/data/designs.json", JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out)) {
  const g = v.state.garment;
  const parts = Object.entries(v.state.parts).map(([p, o]) => `${p}=${o.material ?? ""}${o.color ? " " + o.color : ""}`).join(", ");
  console.log(`${k.padEnd(10)} ${v.title} · ${g?.type} ${g?.neckline} ${g?.body?.length}cm · ${parts}`);
}
