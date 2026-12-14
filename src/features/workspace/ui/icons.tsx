/**
 * Semantic icon names used by the atelier, mapped onto the identity icon set (`@/icons`).
 * One indirection so the identity's final naming is a change in this file only.
 */
import { Icon, type IconName } from "@/icons";

export const WS_ICONS = {
  navigate: "navigate",
  annotate: "annotate",
  pin: "pin",
  pattern: "pattern",
  compare: "compare",
  compareToggle: "compare-toggle",
  parts: "parts",
  look: "hanger",
  garment: "garment",
  library: "library",
  fabric: "fabric",
  eye: "visible",
  eyeOff: "hidden",
  lock: "lock",
  offline: "offline",
  undo: "undo",
  redo: "redo",
  save: "save",
  version: "version",
  signoff: "approve",
  requestChanges: "request-changes",
  comment: "comment",
  note: "note",
  fit: "fit-note",
  resolve: "resolve",
  check: "resolve",
  export: "export",
  upload: "upload",
  restore: "restore",
  trash: "trash",
  plus: "plus",
  close: "close",
  more: "more",
  externalLink: "external-link",
  frame: "frame",
  views: "camera",
  environment: "light",
  background: "background",
  dressForm: "dress-form",
  ai: "ai",
  alternative: "alternative",
  adopt: "adopt",
  history: "history",
  timeline: "timeline",
  chevronDown: "chevron-down",
  chevronRight: "chevron-right",
  chevronLeft: "chevron-left",
  chevronUp: "chevron-up",
  search: "search",
  filter: "filter",
  user: "user",
  team: "team",
  warning: "warning",
  info: "info",
  keyboard: "keyboard",
  verified: "verified",
  evidence: "evidence",
} as const satisfies Record<string, IconName>;

export type WsIconName = keyof typeof WS_ICONS;

export function WsIcon({ name, size = 16, label, className }: { name: WsIconName; size?: 16 | 20 | 24; label?: string; className?: string }) {
  return <Icon name={WS_ICONS[name]} size={size} label={label} className={className} />;
}
