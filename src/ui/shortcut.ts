/**
 * Keyboard shortcut notation — OWNER: atelier-components. Pure (usable on server and client).
 *
 * One notation for display, ARIA and handling, so what a tooltip shows is exactly what the handler accepts:
 *   "mod+shift+z"  — `mod` is ⌘ on Apple platforms and Ctrl elsewhere
 *   "alt+arrowup", "shift+?", "f", "esc", "mod+enter", "mod+plus"
 * Tokens are case-insensitive and joined with "+". Use "plus" for the + key itself.
 */

export type Platform = "mac" | "other";

export type ModifierToken = "mod" | "ctrl" | "alt" | "shift" | "meta";

export interface ParsedShortcut {
  modifiers: ModifierToken[];
  /** Normalised key token, e.g. "z", "arrowup", "enter", "f2", "?". */
  key: string;
}

const MODIFIER_ALIASES: Record<string, ModifierToken> = {
  mod: "mod",
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  option: "alt",
  opt: "alt",
  shift: "shift",
  meta: "meta",
  cmd: "meta",
  command: "meta",
  win: "meta",
};

const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
  return: "enter",
  del: "delete",
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
  spacebar: "space",
  " ": "space",
  "+": "plus",
};

export function parseShortcut(shortcut: string): ParsedShortcut {
  const raw = shortcut.trim().toLowerCase();
  if (!raw) throw new Error("Empty shortcut");
  // Split on "+" but keep a literal "+" key ("+" → plus, "mod++" → mod, plus).
  const parts =
    raw === "+" ? ["plus"] : raw.endsWith("++") ? [...raw.slice(0, -2).split("+"), "plus"] : raw.split("+");
  const modifiers: ModifierToken[] = [];
  let key: string | null = null;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (!p) throw new Error(`Malformed shortcut "${shortcut}"`);
    const mod = MODIFIER_ALIASES[p];
    if (mod && i < parts.length - 1) {
      if (key !== null) throw new Error(`Modifier after key in "${shortcut}"`);
      if (!modifiers.includes(mod)) modifiers.push(mod);
      continue;
    }
    if (key !== null) throw new Error(`Shortcut "${shortcut}" has more than one non-modifier key`);
    key = KEY_ALIASES[p] ?? p;
  }
  if (key === null) throw new Error(`Shortcut "${shortcut}" has no key`);
  return { modifiers, key };
}

/** Resolve `mod` to the platform modifier. */
function resolvedModifiers(parsed: ParsedShortcut, platform: Platform): Exclude<ModifierToken, "mod">[] {
  const set = new Set<Exclude<ModifierToken, "mod">>();
  for (const m of parsed.modifiers) set.add(m === "mod" ? (platform === "mac" ? "meta" : "ctrl") : m);
  return [...set];
}

const MAC_MOD_ORDER = ["ctrl", "alt", "shift", "meta"] as const; // ⌃ ⌥ ⇧ ⌘ (Apple HIG order)
const OTHER_MOD_ORDER = ["ctrl", "alt", "shift", "meta"] as const;

const MAC_MOD_SYMBOL = { ctrl: "⌃", alt: "⌥", shift: "⇧", meta: "⌘" } as const;
const OTHER_MOD_LABEL = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" } as const;

const KEY_SYMBOL_MAC: Record<string, string> = {
  enter: "↩",
  escape: "Esc",
  backspace: "⌫",
  delete: "⌦",
  tab: "⇥",
  space: "Space",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  pageup: "PgUp",
  pagedown: "PgDn",
  home: "Home",
  end: "End",
  plus: "+",
};

const KEY_LABEL_OTHER: Record<string, string> = {
  enter: "Enter",
  escape: "Esc",
  backspace: "Backspace",
  delete: "Del",
  tab: "Tab",
  space: "Space",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  pageup: "PgUp",
  pagedown: "PgDn",
  home: "Home",
  end: "End",
  plus: "+",
};

function keyLabel(key: string, platform: Platform): string {
  const table = platform === "mac" ? KEY_SYMBOL_MAC : KEY_LABEL_OTHER;
  if (table[key]) return table[key];
  if (/^f\d{1,2}$/.test(key)) return key.toUpperCase();
  return key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
}

export interface FormattedShortcut {
  /** Visual key caps in order, e.g. ["⇧", "⌘", "Z"] or ["Ctrl", "Shift", "Z"]. */
  keys: string[];
  /** Compact display string: "⇧⌘Z" on mac, "Ctrl+Shift+Z" elsewhere. */
  text: string;
  /** Semantic tokens (resolved modifiers + key) for localised spoken labels. */
  tokens: string[];
}

export function formatShortcut(shortcut: string, platform: Platform): FormattedShortcut {
  const parsed = parseShortcut(shortcut);
  const mods = resolvedModifiers(parsed, platform);
  const order = platform === "mac" ? MAC_MOD_ORDER : OTHER_MOD_ORDER;
  const ordered = order.filter((m) => mods.includes(m));
  const modKeys = ordered.map((m) => (platform === "mac" ? MAC_MOD_SYMBOL[m] : OTHER_MOD_LABEL[m]));
  const k = keyLabel(parsed.key, platform);
  const keys = [...modKeys, k];
  return {
    keys,
    text: platform === "mac" ? keys.join("") : keys.join("+"),
    tokens: [...ordered, parsed.key],
  };
}

const ARIA_MOD = { ctrl: "Control", alt: "Alt", shift: "Shift", meta: "Meta" } as const;
const ARIA_KEY: Record<string, string> = {
  enter: "Enter",
  escape: "Escape",
  backspace: "Backspace",
  delete: "Delete",
  tab: "Tab",
  space: "Space",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
  pageup: "PageUp",
  pagedown: "PageDown",
  home: "Home",
  end: "End",
  plus: "+",
};

/** Value for the `aria-keyshortcuts` attribute, e.g. "Meta+Shift+Z". */
export function ariaKeyShortcuts(shortcut: string, platform: Platform): string {
  const parsed = parseShortcut(shortcut);
  const mods = resolvedModifiers(parsed, platform);
  const ordered = (["ctrl", "alt", "shift", "meta"] as const).filter((m) => mods.includes(m));
  const key = ARIA_KEY[parsed.key] ?? (parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key.toUpperCase());
  return [...ordered.map((m) => ARIA_MOD[m]), key].join("+");
}

/** Minimal shape of a KeyboardEvent needed for matching (works with DOM and React events). */
export interface KeyLike {
  key: string;
  code?: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

function eventKeyToken(e: KeyLike): string {
  // Letters and digits by physical code so Alt/Option and non-Latin layouts (ru, uz Cyrillic) still match.
  if (e.code && /^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
  if (e.code && /^Digit\d$/.test(e.code)) return e.code.slice(5);
  const k = e.key.toLowerCase();
  if (k === " ") return "space";
  if (k === "+") return "plus";
  if (k === "esc") return "escape";
  return k;
}

/** True when the event matches the shortcut exactly (no extra modifiers), resolving `mod` per platform. */
export function matchShortcut(e: KeyLike, shortcut: string, platform: Platform): boolean {
  const parsed = parseShortcut(shortcut);
  const mods = resolvedModifiers(parsed, platform);
  const want = {
    meta: mods.includes("meta"),
    ctrl: mods.includes("ctrl"),
    alt: mods.includes("alt"),
    shift: mods.includes("shift"),
  };
  const key = eventKeyToken(e);
  // A shifted symbol ("?", "+") already implies Shift on most layouts — don't require it to be listed.
  const isShiftedSymbol = parsed.key.length === 1 && !/[a-z0-9]/.test(parsed.key);
  if (e.metaKey !== want.meta || e.ctrlKey !== want.ctrl || e.altKey !== want.alt) return false;
  if (!isShiftedSymbol && e.shiftKey !== want.shift) return false;
  return key === parsed.key;
}

/** Best-effort platform detection (client only). */
export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const p = nav.userAgentData?.platform || nav.platform || nav.userAgent || "";
  return /mac|iphone|ipad|ipod/i.test(p) ? "mac" : "other";
}
