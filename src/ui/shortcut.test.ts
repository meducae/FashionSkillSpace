import { describe, expect, it } from "vitest";
import { ariaKeyShortcuts, formatShortcut, matchShortcut, parseShortcut } from "./shortcut";

const ev = (key: string, mods: Partial<{ meta: boolean; ctrl: boolean; alt: boolean; shift: boolean }> = {}, code?: string) => ({
  key,
  code,
  metaKey: !!mods.meta,
  ctrlKey: !!mods.ctrl,
  altKey: !!mods.alt,
  shiftKey: !!mods.shift,
});

describe("parseShortcut", () => {
  it("parses modifiers and key, case-insensitively, with aliases", () => {
    expect(parseShortcut("Mod+Shift+Z")).toEqual({ modifiers: ["mod", "shift"], key: "z" });
    expect(parseShortcut("cmd+option+up")).toEqual({ modifiers: ["meta", "alt"], key: "arrowup" });
    expect(parseShortcut("esc")).toEqual({ modifiers: [], key: "escape" });
  });
  it("supports the plus key", () => {
    expect(parseShortcut("mod++")).toEqual({ modifiers: ["mod"], key: "plus" });
    expect(parseShortcut("+")).toEqual({ modifiers: [], key: "plus" });
    expect(parseShortcut("mod+plus")).toEqual({ modifiers: ["mod"], key: "plus" });
  });
  it("treats a lone modifier name as the key", () => {
    expect(parseShortcut("shift")).toEqual({ modifiers: [], key: "shift" });
  });
  it("rejects malformed input", () => {
    expect(() => parseShortcut("")).toThrow();
    expect(() => parseShortcut("mod+a+b")).toThrow();
  });
});

describe("formatShortcut", () => {
  it("uses Apple symbols in HIG order on mac", () => {
    expect(formatShortcut("shift+mod+z", "mac").text).toBe("⇧⌘Z");
    expect(formatShortcut("mod+alt+ctrl+k", "mac").text).toBe("⌃⌥⌘K");
    expect(formatShortcut("mod+enter", "mac").keys).toEqual(["⌘", "↩"]);
  });
  it("uses words joined by + elsewhere", () => {
    expect(formatShortcut("mod+shift+z", "other").text).toBe("Ctrl+Shift+Z");
    expect(formatShortcut("alt+arrowup", "other").text).toBe("Alt+↑");
    expect(formatShortcut("f2", "other").text).toBe("F2");
  });
  it("exposes resolved tokens for spoken labels", () => {
    expect(formatShortcut("mod+k", "mac").tokens).toEqual(["meta", "k"]);
    expect(formatShortcut("mod+k", "other").tokens).toEqual(["ctrl", "k"]);
  });
});

describe("ariaKeyShortcuts", () => {
  it("resolves mod per platform", () => {
    expect(ariaKeyShortcuts("mod+shift+z", "mac")).toBe("Shift+Meta+Z");
    expect(ariaKeyShortcuts("mod+shift+z", "other")).toBe("Control+Shift+Z");
    expect(ariaKeyShortcuts("esc", "other")).toBe("Escape");
  });
});

describe("matchShortcut", () => {
  it("matches exact modifiers only", () => {
    expect(matchShortcut(ev("z", { meta: true }, "KeyZ"), "mod+z", "mac")).toBe(true);
    expect(matchShortcut(ev("z", { meta: true, shift: true }, "KeyZ"), "mod+z", "mac")).toBe(false);
    expect(matchShortcut(ev("z", { ctrl: true }, "KeyZ"), "mod+z", "mac")).toBe(false);
    expect(matchShortcut(ev("z", { ctrl: true }, "KeyZ"), "mod+z", "other")).toBe(true);
  });
  it("matches letters by physical key on non-Latin layouts", () => {
    // Russian layout: the Z key produces "я".
    expect(matchShortcut(ev("я", { meta: true }, "KeyZ"), "mod+z", "mac")).toBe(true);
    // Option+O on mac produces "ø".
    expect(matchShortcut(ev("ø", { alt: true }, "KeyO"), "alt+o", "mac")).toBe(true);
  });
  it("does not require shift for shifted symbols", () => {
    expect(matchShortcut(ev("?", { shift: true }, "Slash"), "?", "other")).toBe(true);
  });
  it("matches named keys", () => {
    expect(matchShortcut(ev("Escape"), "esc", "mac")).toBe(true);
    expect(matchShortcut(ev(" ", {}, "Space"), "space", "mac")).toBe(true);
    expect(matchShortcut(ev("ArrowUp", { alt: true }), "alt+up", "other")).toBe(true);
  });
});
