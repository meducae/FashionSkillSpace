import { describe, expect, it } from "vitest";
import { matchShortcut, shortcutHint, type KeyLike } from "./shortcuts";

const key = (code: string, extra: Partial<KeyLike> = {}): KeyLike => ({
  code,
  key: "",
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});

describe("matchShortcut", () => {
  it("maps tool keys by physical code, so a Russian layout works too", () => {
    expect(matchShortcut(key("KeyV", { key: "м" }), "mac")).toBe("tool.navigate");
    expect(matchShortcut(key("KeyN", { key: "т" }), "mac")).toBe("tool.annotate");
    expect(matchShortcut(key("KeyP", { key: "з" }), "other")).toBe("tool.pattern");
    expect(matchShortcut(key("KeyC", { key: "с" }), "other")).toBe("tool.compare");
  });

  it("uses ⌘ on mac and Ctrl elsewhere", () => {
    expect(matchShortcut(key("KeyS", { metaKey: true }), "mac")).toBe("version.save");
    expect(matchShortcut(key("KeyS", { ctrlKey: true }), "mac")).toBeNull();
    expect(matchShortcut(key("KeyS", { ctrlKey: true }), "other")).toBe("version.save");
    expect(matchShortcut(key("KeyZ", { metaKey: true }), "mac")).toBe("edit.undo");
    expect(matchShortcut(key("KeyZ", { metaKey: true, shiftKey: true }), "mac")).toBe("edit.redo");
    expect(matchShortcut(key("KeyY", { ctrlKey: true }), "other")).toBe("edit.redo");
  });

  it("standard views on 1–6, panels on [ and ], help on ?", () => {
    expect(matchShortcut(key("Digit1"), "mac")).toBe("view.front");
    expect(matchShortcut(key("Digit5"), "mac")).toBe("view.three_quarter");
    expect(matchShortcut(key("Numpad6"), "mac")).toBe("view.detail");
    expect(matchShortcut(key("BracketLeft"), "mac")).toBe("panel.left");
    expect(matchShortcut(key("BracketRight"), "mac")).toBe("panel.right");
    expect(matchShortcut(key("Slash", { shiftKey: true, key: "?" }), "mac")).toBe("help");
    expect(matchShortcut(key("Digit7", { shiftKey: true, key: "?" }), "other")).toBe("help");
  });

  it("does not fire tools with modifiers (leaves browser shortcuts alone)", () => {
    expect(matchShortcut(key("KeyV", { metaKey: true }), "mac")).toBeNull();
    expect(matchShortcut(key("KeyC", { altKey: true }), "mac")).toBeNull();
    expect(matchShortcut(key("KeyF", { shiftKey: true }), "mac")).toBeNull();
  });

  it("formats hints per platform", () => {
    expect(shortcutHint("version.save", "mac")).toBe("⌘S");
    expect(shortcutHint("version.save", "other")).toBe("Ctrl+S");
    expect(shortcutHint("tool.annotate", "mac")).toBe("N");
  });
});
