/**
 * Credit suggestions for "Save version": which of the author's project roles best describes what actually changed
 * (deterministic diff of the version's base → working copy). Fashion credits are per role, like a masthead, so the
 * role matters: a fabric change is textile work, a styling change is the stylist's, light and camera are the
 * photographer's. The author edits the suggestion; nothing is inferred from activity counts.
 */
import type { StateChange } from "@/contracts/design-state";
import { ROLE_CAPABILITIES, type ProjectRole } from "@/contracts/roles";

/** Roles that can author a version (have `design.version`). */
export function versionRoles(roles: readonly ProjectRole[]): ProjectRole[] {
  return roles.filter((r) => ROLE_CAPABILITIES[r].includes("design.version"));
}

/** Preferred roles per kind of change, most specific first. */
export function rolePreferences(change: StateChange): readonly ProjectRole[] {
  switch (change.scope) {
    case "base":
      return ["3d_artist", "designer"];
    case "garment":
      // The garment's construction (silhouette, collar, sleeves, pockets) is the designer's call (D-023).
      return ["designer", "3d_artist"];
    case "accessory":
      return ["stylist", "designer"];
    case "presentation":
      return ["photographer", "3d_artist", "designer"];
    case "part":
      switch (change.field) {
        case "material":
        case "pattern":
        case "roughness":
        case "metalness":
        case "sheen":
        case "sheenColor":
        case "sheenRoughness":
          return ["textile_specialist", "designer", "3d_artist"];
        case "color":
          return ["designer", "textile_specialist", "stylist"];
        case "visible":
          return ["designer", "3d_artist", "stylist"];
      }
  }
}

/**
 * The author's role that covers the most of the change set (weights 3/2/1 by preference rank).
 * Ties keep the order of `roles` (the member's own ordering). Null when none of their roles can version.
 */
export function suggestCreditRole(roles: readonly ProjectRole[], changes: readonly StateChange[]): ProjectRole | null {
  const candidates = versionRoles(roles);
  if (candidates.length === 0) return null;
  if (changes.length === 0) return candidates[0]!;
  let best = candidates[0]!;
  let bestScore = -1;
  for (const role of candidates) {
    let score = 0;
    for (const change of changes) {
      const rank = rolePreferences(change).indexOf(role);
      if (rank >= 0) score += 3 - Math.min(rank, 2);
    }
    if (score > bestScore) {
      best = role;
      bestScore = score;
    }
  }
  return best;
}
