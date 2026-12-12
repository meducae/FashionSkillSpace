/**
 * Workspace keyboard map. Matching uses physical key codes (`KeyboardEvent.code`), so tool keys work the same
 * on Latin, Uzbek and Russian (ЙЦУКЕН) layouts — the layout most of our users type Cyrillic with.
 * Pure: the hook in useShortcuts.ts wires it to the document.
 */
import type { StandardView } from "@/contracts/design-state";

export type ShortcutCommand =
  | "tool.navigate"
  | "tool.annotate"
  | "tool.pattern"
  | "tool.compare"
  | "version.save"
  | "edit.undo"
  | "edit.redo"
  | "view.frame"
  | `view.${StandardView}`
  | "panel.left"
  | "panel.right"
  | "view.focus"
  | "escape"
  | "help";

export type Platform = "mac" | "other";

export interface KeyLike {
  code: string;
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const VIEW_DIGITS: Record<string, StandardView> = {
  Digit1: "front",
  Digit2: "back",
  Digit3: "left",
  Digit4: "right",
  Digit5: "three_quarter",
  Digit6: "detail",
  Numpad1: "front",
  Numpad2: "back",
  Numpad3: "left",
  Numpad4: "right",
  Numpad5: "three_quarter",
  Numpad6: "detail",
};

const SINGLE_KEYS: Record<string, ShortcutCommand> = {
  KeyV: "tool.navigate",
  KeyN: "tool.annotate",
  KeyP: "tool.pattern",
  KeyC: "tool.compare",
  KeyF: "view.frame",
  BracketLeft: "panel.left",
  BracketRight: "panel.right",
  Backslash: "view.focus",
};

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const p = nav.userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/i.test(p) ? "mac" : "other";
}

/** Map a key event to a workspace command, or null. Does not look at the event target (see isTextEntryTarget). */
export function matchShortcut(e: KeyLike, platform: Platform): ShortcutCommand | null {
  const mod = platform === "mac" ? e.metaKey : e.ctrlKey;
  const otherMod = platform === "mac" ? e.ctrlKey : e.metaKey;
  if (otherMod) return null;

  if (mod) {
    if (e.altKey) return null;
    if (e.code === "KeyS" && !e.shiftKey) return "version.save";
    if (e.code === "KeyZ") return e.shiftKey ? "edit.redo" : "edit.undo";
    if (platform === "other" && e.code === "KeyY" && !e.shiftKey) return "edit.redo";
    return null;
  }

  if (e.altKey) return null;
  if (e.code === "Escape") return "escape";
  // "?" is Shift+/ on most layouts; on others the produced character is the reliable signal.
  if ((e.code === "Slash" && e.shiftKey) || e.key === "?") return "help";
  if (e.shiftKey) return null;
  const view = VIEW_DIGITS[e.code];
  if (view) return `view.${view}`;
  return SINGLE_KEYS[e.code] ?? null;
}

/** True when the key press is meant for a text field (single-key shortcuts must not steal typing). */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  if (el.tagName === "INPUT") {
    const type = ((el as HTMLInputElement).type || "text").toLowerCase();
    return !["checkbox", "radio", "range", "button", "submit", "reset", "color", "file"].includes(type);
  }
  return el.getAttribute("role") === "textbox" || el.getAttribute("role") === "combobox";
}

/** Commands still honoured while typing in a text field. */
export const ALLOWED_WHILE_TYPING: ReadonlySet<ShortcutCommand> = new Set(["version.save"]);

/** Display order + key labels for the shortcuts overlay (labels are keycaps, not translated). */
export interface ShortcutDoc {
  command: ShortcutCommand;
  keys: (platform: Platform) => string[];
}

const mod = (p: Platform) => (p === "mac" ? "⌘" : "Ctrl");
const shift = (p: Platform) => (p === "mac" ? "⇧" : "Shift");

export const SHORTCUT_GROUPS: { id: "tools" | "edit" | "view" | "panels"; items: ShortcutDoc[] }[] = [
  {
    id: "tools",
    items: [
      { command: "tool.navigate", keys: () => ["V"] },
      { command: "tool.annotate", keys: () => ["N"] },
      { command: "tool.pattern", keys: () => ["P"] },
      { command: "tool.compare", keys: () => ["C"] },
    ],
  },
  {
    id: "edit",
    items: [
      { command: "edit.undo", keys: (p) => [mod(p), "Z"] },
      { command: "edit.redo", keys: (p) => [shift(p), mod(p), "Z"] },
      { command: "version.save", keys: (p) => [mod(p), "S"] },
      { command: "escape", keys: () => ["Esc"] },
    ],
  },
  {
    id: "view",
    items: [
      { command: "view.frame", keys: () => ["F"] },
      { command: "view.front", keys: () => ["1"] },
      { command: "view.back", keys: () => ["2"] },
      { command: "view.left", keys: () => ["3"] },
      { command: "view.right", keys: () => ["4"] },
      { command: "view.three_quarter", keys: () => ["5"] },
      { command: "view.detail", keys: () => ["6"] },
    ],
  },
  {
    id: "panels",
    items: [
      { command: "panel.left", keys: () => ["["] },
      { command: "panel.right", keys: () => ["]"] },
      { command: "view.focus", keys: () => ["\\"] },
      { command: "help", keys: () => ["?"] },
    ],
  },
];

/** The same shortcuts in the @/ui notation ("mod+shift+z"), for IconButton/Tooltip/Kbd and aria-keyshortcuts. */
export const SHORTCUT_SPEC: Record<ShortcutCommand, string> = {
  "tool.navigate": "v",
  "tool.annotate": "n",
  "tool.pattern": "p",
  "tool.compare": "c",
  "version.save": "mod+s",
  "edit.undo": "mod+z",
  "edit.redo": "mod+shift+z",
  "view.frame": "f",
  "view.front": "1",
  "view.back": "2",
  "view.left": "3",
  "view.right": "4",
  "view.three_quarter": "5",
  "view.detail": "6",
  "panel.left": "[",
  "panel.right": "]",
  "view.focus": "\\",
  escape: "esc",
  help: "?",
};

/** Short keycap hint for tooltips, e.g. "⌘S" / "Ctrl+S" / "V". */
export function shortcutHint(command: ShortcutCommand, platform: Platform): string | null {
  for (const g of SHORTCUT_GROUPS) {
    const doc = g.items.find((i) => i.command === command);
    if (doc) return doc.keys(platform).join(platform === "mac" ? "" : "+");
  }
  return null;
}
