/* QA-004 repro: `node e2e/fixtures/sqlite-replace-probe.mjs`. INSERT OR REPLACE bypasses BEFORE DELETE triggers unless recursive_triggers is ON. OWNER: atelier-qa. */
import Database from "better-sqlite3";
const db = new Database(":memory:");
db.exec(`CREATE TABLE maintenance(id INTEGER PRIMARY KEY, enabled INTEGER); INSERT INTO maintenance VALUES (1,0);
CREATE TABLE versions(id TEXT PRIMARY KEY, note TEXT);
CREATE TRIGGER v_no_update BEFORE UPDATE ON versions BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER v_no_delete BEFORE DELETE ON versions WHEN NOT EXISTS (SELECT 1 FROM maintenance WHERE id=1 AND enabled=1) BEGIN SELECT RAISE(ABORT, 'append-only'); END;
INSERT INTO versions VALUES ('v1','original');`);
const cases = [
  ["UPDATE", "UPDATE versions SET note='x' WHERE id='v1'"],
  ["DELETE", "DELETE FROM versions WHERE id='v1'"],
  ["INSERT OR REPLACE", "INSERT OR REPLACE INTO versions VALUES ('v1','rewritten')"],
  ["UPSERT DO UPDATE", "INSERT INTO versions VALUES ('v1','u') ON CONFLICT(id) DO UPDATE SET note=excluded.note"],
];
for (const [label, sql] of cases) {
  try { db.exec(sql); console.log(`${label} -> ALLOWED, row now:`, db.prepare("SELECT note FROM versions WHERE id='v1'").get()); }
  catch (e) { console.log(`${label} -> blocked: ${e.message}`); }
}
db.pragma("recursive_triggers = ON");
try { db.exec("INSERT OR REPLACE INTO versions VALUES ('v1','after-pragma')"); console.log("recursive_triggers=ON: INSERT OR REPLACE -> ALLOWED"); }
catch (e) { console.log(`recursive_triggers=ON: INSERT OR REPLACE -> blocked: ${e.message}`); }
