/**
 * Append-only history: versions, review_decisions and evidence can never be rewritten — with the
 * recursive_triggers pragma (our connections) AND without it (any other client), QA-004 / QA-014.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { migrateDatabase, openDatabase } from "./index";

const T = "2026-12-01T10:00:00.000Z";

function seedRows(client: Database.Database) {
  client.exec(`
    INSERT INTO users (id, email, handle, name, primary_role, created_at) VALUES ('u1', 'u1@t', 'u1', 'U1', 'designer', '${T}');
    INSERT INTO projects (id, title, owner_id, created_at, updated_at) VALUES ('p1', 'P', 'u1', '${T}', '${T}');
    INSERT INTO blobs (hash, size, content_type, created_at) VALUES ('${"a".repeat(64)}', 1, 'model/gltf-binary', '${T}');
    INSERT INTO assets (id, kind, name, blob_hash, original_blob_hash, manifest, created_at) VALUES ('a1', 'garment', 'A', '${"a".repeat(64)}', '${"a".repeat(64)}', '{}', '${T}');
    INSERT INTO designs (id, project_id, title, category, base_asset_id, created_by_id, created_at, updated_at) VALUES ('d1', 'p1', 'D', 'dress', 'a1', 'u1', '${T}', '${T}');
    INSERT INTO alternatives (id, design_id, name, kind, created_by_id, created_at, updated_at) VALUES ('alt1', 'd1', 'main', 'main', 'u1', '${T}', '${T}');
    INSERT INTO versions (id, design_id, alternative_id, number, state, state_hash, hash, author_id, note, origin, created_at) VALUES ('v1', 'd1', 'alt1', 1, '{}', 's', 'h1', 'u1', '', 'import', '${T}');
    INSERT INTO reviews (id, project_id, design_id, version_id, title, requested_by_id, created_at, updated_at) VALUES ('r1', 'p1', 'd1', 'v1', 'R', 'u1', '${T}', '${T}');
    INSERT INTO review_decisions (id, review_id, reviewer_id, reviewer_role, decision, summary, created_at) VALUES ('dec1', 'r1', 'u1', 'art_director', 'approve', 'ok', '${T}');
    INSERT INTO evidence (id, user_id, kind, role, project_id, review_id, version_id, credibility, outcome, scope, source_key, created_at) VALUES ('e1', 'u1', 'approved_version', 'designer', 'p1', 'r1', 'v1', 1, 1, 1, 'k', '${T}');
  `);
}

const ATTACKS: Record<string, string[]> = {
  versions: [
    "UPDATE versions SET note = 'rewritten' WHERE id = 'v1'",
    "DELETE FROM versions WHERE id = 'v1'",
    `INSERT OR REPLACE INTO versions (id, design_id, alternative_id, number, state, state_hash, hash, author_id, note, origin, created_at) VALUES ('v1', 'd1', 'alt1', 1, '{}', 's', 'h1x', 'u1', 'rewritten', 'manual', '${T}')`,
    `INSERT INTO versions (id, design_id, alternative_id, number, state, state_hash, hash, author_id, note, origin, created_at) VALUES ('v1', 'd1', 'alt1', 9, '{}', 's', 'h9', 'u1', 'x', 'manual', '${T}') ON CONFLICT(id) DO UPDATE SET note = 'rewritten'`,
  ],
  review_decisions: [
    "UPDATE review_decisions SET decision = 'request_changes' WHERE id = 'dec1'",
    "DELETE FROM review_decisions WHERE id = 'dec1'",
    `INSERT OR REPLACE INTO review_decisions (id, review_id, reviewer_id, reviewer_role, decision, summary, created_at) VALUES ('dec1', 'r1', 'u1', 'art_director', 'request_changes', 'x', '${T}')`,
    `INSERT INTO review_decisions (id, review_id, reviewer_id, reviewer_role, decision, summary, created_at) VALUES ('dec1', 'r1', 'u1', 'art_director', 'approve', 'x', '${T}') ON CONFLICT(id) DO UPDATE SET summary = 'rewritten'`,
  ],
  evidence: [
    "UPDATE evidence SET credibility = 5 WHERE id = 'e1'",
    "DELETE FROM evidence WHERE id = 'e1'",
    `INSERT OR REPLACE INTO evidence (id, user_id, kind, role, credibility, outcome, scope, source_key, created_at) VALUES ('e1', 'u1', 'approved_version', 'designer', 9, 9, 9, 'k', '${T}')`,
    `INSERT INTO evidence (id, user_id, kind, role, credibility, outcome, scope, source_key, created_at) VALUES ('e1', 'u1', 'approved_version', 'designer', 1, 1, 1, 'k', '${T}') ON CONFLICT(id) DO UPDATE SET credibility = 9`,
  ],
};

const snapshot = (client: Database.Database) => ({
  v: client.prepare("SELECT * FROM versions").all(),
  d: client.prepare("SELECT * FROM review_decisions").all(),
  e: client.prepare("SELECT * FROM evidence").all(),
});

describe("append-only tables", () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-db-"));
    file = path.join(dir, "t.sqlite");
    const db = openDatabase(file);
    seedRows(db.$client);
    db.$client.close();
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("has every guard trigger after migrations", () => {
    const db = openDatabase(file);
    const names = (db.$client.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all() as { name: string }[]).map((r) => r.name);
    for (const table of ["versions", "review_decisions", "evidence"])
      for (const suffix of ["no_update", "no_delete", "no_replace"]) expect(names).toContain(`${table}_${suffix}`);
    db.$client.close();
  });

  for (const recursive of [true, false]) {
    describe(recursive ? "with recursive_triggers ON (our connections)" : "with recursive_triggers OFF (any other client)", () => {
      for (const [table, statements] of Object.entries(ATTACKS)) {
        it(`refuses UPDATE / DELETE / INSERT OR REPLACE / UPSERT on ${table}`, () => {
          const client = new Database(file);
          client.pragma("foreign_keys = ON");
          client.pragma(`recursive_triggers = ${recursive ? "ON" : "OFF"}`);
          const before = snapshot(client);
          for (const sql of statements) expect(() => client.prepare(sql).run(), sql).toThrow(/immutable|append-only/);
          expect(snapshot(client)).toEqual(before);
          client.close();
        });
      }
    });
  }

  it("allows deletes only inside a maintenance transaction (seed reset), invisible to others", () => {
    const client = new Database(file);
    client.pragma("foreign_keys = ON");
    const reset = client.transaction(() => {
      client.pragma("defer_foreign_keys = ON");
      client.prepare("UPDATE maintenance SET enabled = 1 WHERE id = 1").run();
      client.prepare("DELETE FROM evidence").run();
      client.prepare("DELETE FROM review_decisions").run();
      client.prepare("DELETE FROM reviews").run();
      client.prepare("DELETE FROM versions").run();
      client.prepare("UPDATE maintenance SET enabled = 0 WHERE id = 1").run();
    });
    reset.immediate();
    expect(client.prepare("SELECT count(*) AS n FROM versions").get()).toEqual({ n: 0 });
    expect(client.prepare("SELECT enabled FROM maintenance").get()).toEqual({ enabled: 0 });
    expect(() => client.prepare("INSERT INTO maintenance (id, enabled) VALUES (2, 1)").run()).toThrow(/exactly one row/);
    client.close();
  });

  it("refuses deleting what evidence points to while it exists (no silent unlink)", () => {
    const client = new Database(file);
    client.pragma("foreign_keys = ON");
    expect(() => client.prepare("DELETE FROM reviews WHERE id = 'r1'").run()).toThrow();
    client.close();
  });

  it("migrations are idempotent", () => {
    const db = openDatabase(file);
    expect(migrateDatabase(db.$client)).toBe(0);
    db.$client.close();
  });
});
