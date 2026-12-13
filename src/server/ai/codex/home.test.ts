import { lstat, mkdtemp, readFile, readlink, rm, symlink, unlink, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { codexHomeConfig, ensureCodexHome } from "./home";

let tmp: string;
let home: string;
let source: string;

beforeEach(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "atelier-codex-home-"));
  home = path.join(tmp, "codex-home");
  source = path.join(tmp, "dot-codex-auth.json");
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

describe("codexHomeConfig", () => {
  it("is minimal: model, read-only, no web, no project docs, tools off", () => {
    const toml = codexHomeConfig("gpt-6.2-astra");
    expect(toml).toContain('model = "gpt-6.2-astra"');
    expect(toml).toContain('sandbox_mode = "read-only"');
    expect(toml).toContain('approval_policy = "never"');
    expect(toml).toContain('web_search = "disabled"');
    expect(toml).toContain("project_doc_max_bytes = 0");
    expect(toml).toContain("[agents]\nenabled = false");
    for (const feature of ["shell_tool", "unified_exec", "view_image", "plugins", "hooks", "apps", "memories"]) {
      expect(toml).toContain(`${feature} = false`);
    }
    expect(toml).not.toMatch(/mcp_servers|notify|\[plugins/);
  });
});

describe("ensureCodexHome", () => {
  it("writes the config and links the shared login without copying it", async () => {
    await writeFile(source, '{"tokens":"x"}');
    const status = await ensureCodexHome({ home, authSource: source, model: "m" });
    expect(status.auth).toBe("linked");
    expect(await readFile(path.join(home, "config.toml"), "utf8")).toBe(codexHomeConfig("m"));
    const link = path.join(home, "auth.json");
    expect((await lstat(link)).isSymbolicLink()).toBe(true);
    expect(await readlink(link)).toBe(source);
    // idempotent
    expect((await ensureCodexHome({ home, authSource: source, model: "m" })).auth).toBe("linked");
  });

  it("reports a missing login without failing", async () => {
    const status = await ensureCodexHome({ home, authSource: source, model: "m" });
    expect(status.auth).toBe("missing");
  });

  it("re-points a stale link", async () => {
    await writeFile(source, "{}");
    await ensureCodexHome({ home, authSource: source, model: "m" });
    const link = path.join(home, "auth.json");
    await unlink(link);
    await symlink(path.join(tmp, "elsewhere.json"), link);
    expect((await ensureCodexHome({ home, authSource: source, model: "m" })).auth).toBe("linked");
    expect(await readlink(link)).toBe(source);
  });

  it("keeps a newer file Codex wrote in place of the link and reports the divergence", async () => {
    await writeFile(source, "{}");
    const old = new Date(Date.now() - 60_000);
    await utimes(source, old, old);
    await ensureCodexHome({ home, authSource: source, model: "m" });
    const link = path.join(home, "auth.json");
    await unlink(link);
    await writeFile(link, '{"refreshed":true}');
    const status = await ensureCodexHome({ home, authSource: source, model: "m" });
    expect(status.auth).toBe("diverged");
    expect(await readFile(link, "utf8")).toBe('{"refreshed":true}');
  });

  it("replaces an older stray file with the link", async () => {
    await writeFile(source, "{}");
    await ensureCodexHome({ home, authSource: source, model: "m" });
    const link = path.join(home, "auth.json");
    await unlink(link);
    await writeFile(link, "{}");
    const old = new Date(Date.now() - 60_000);
    await utimes(link, old, old);
    expect((await ensureCodexHome({ home, authSource: source, model: "m" })).auth).toBe("linked");
    expect((await lstat(link)).isSymbolicLink()).toBe(true);
  });
});
