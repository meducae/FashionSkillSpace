/**
 * Path → owning session, from docs/architecture.md §10. Used by the QA scripts to route findings.
 * OWNER: atelier-qa. Keep in sync with architecture §10 (first matching rule wins).
 */
export type Owner =
  | "lead"
  | "atelier-identity"
  | "atelier-components"
  | "atelier-product"
  | "atelier-platform"
  | "atelier-ai"
  | "codex-assets"
  | "codex-engine"
  | "atelier-uiws"
  | "atelier-uipub"
  | "atelier-qa"
  | "shared"
  | "unknown";

const MESSAGE_NAMESPACE_OWNERS: Record<string, Owner> = {
  common: "atelier-identity",
  ui: "atelier-components",
  roles: "atelier-product",
  skills: "atelier-product",
  errors: "atelier-platform",
  ai: "atelier-ai",
  workspace: "atelier-uiws",
  project: "atelier-uiws",
  review: "atelier-uiws",
  landing: "atelier-uipub",
  discover: "atelier-uipub",
  folio: "atelier-uipub",
  house: "atelier-uipub",
  studio: "atelier-uipub",
  auth: "atelier-uipub",
  shell: "atelier-uipub",
};

/** Ordered rules: [pattern, owner]. Patterns are matched against repo-relative POSIX paths. */
const RULES: [RegExp, Owner][] = [
  [/^src\/server\/ai\//, "atelier-ai"],
  [/^src\/app\/api\/ai\//, "atelier-ai"],
  [/^src\/features\/ai\//, "atelier-ai"],
  [/^docs\/research\/ai-/, "atelier-ai"],
  [/^src\/server\//, "atelier-platform"],
  [/^src\/client\//, "atelier-platform"],
  [/^src\/app\/api\//, "atelier-platform"],
  [/^scripts\/db-/, "atelier-platform"],
  [/^drizzle(\/|\.config\.ts$)/, "atelier-platform"],
  [/^src\/three\/server\//, "codex-assets"],
  [/^public\/library\//, "codex-assets"],
  [/^src\/app\/internal\/library\//, "codex-assets"],
  [/^scripts\/3d-build-catalog\.ts$/, "codex-assets"],
  [/^src\/three\//, "codex-engine"],
  [/^public\/decoders\//, "codex-engine"],
  [/^src\/app\/internal\/(render|3d-lab)\//, "codex-engine"],
  [/^scripts\/3d-render-previews\.ts$/, "codex-engine"],
  [/^src\/styles\//, "atelier-identity"],
  [/^src\/icons\//, "atelier-identity"],
  [/^public\/(fonts|images|brand)\//, "atelier-identity"],
  [/^src\/app\/(icon|favicon)/, "atelier-identity"],
  [/^docs\/(research\/(design-|typography-icons)|design-system\.md)/, "atelier-identity"],
  [/^src\/ui\//, "atelier-components"],
  [/^src\/app\/internal\/design\//, "atelier-components"],
  [/^src\/seed\/content\//, "atelier-product"],
  [/^docs\/(research\/product-|product\.md|demo-script\.md)/, "atelier-product"],
  [/^src\/features\/(workspace|review|project)\//, "atelier-uiws"],
  [/^src\/app\/projects\//, "atelier-uiws"],
  [/^src\/features\/(landing|discover|folio|house|studio|auth|shell)\//, "atelier-uipub"],
  [/^src\/app\/page\.tsx$/, "atelier-uipub"],
  [/^src\/app\/(signin|signup|discover|briefs|houses|u|studio|credits)\//, "atelier-uipub"],
  [/^src\/app\/(not-found|error|global-error)\.tsx$/, "atelier-uipub"],
  [/^(e2e\/|playwright\.config\.ts$|docs\/qa\/|scripts\/qa-)/, "atelier-qa"],
  [/^docs\/(decisions|reference-map)\.md$/, "shared"],
  [
    /^(AGENTS\.md|package\.json|package-lock\.json|next\.config\.ts|tsconfig\.json|src\/app\/(layout|providers)\.tsx|src\/i18n\/|src\/contracts\/|src\/lib\/|docs\/architecture\.md|docs\/brief\/|docs\/sessions\/|scripts\/lead-)/,
    "lead",
  ],
];

export function ownerOf(relPath: string): Owner {
  const p = relPath.replace(/\\/g, "/").replace(/^\.\//, "");
  const msg = /^messages\/[^/]+\/([^/]+)\.json$/.exec(p);
  if (msg) return MESSAGE_NAMESPACE_OWNERS[msg[1]] ?? "unknown";
  for (const [re, owner] of RULES) if (re.test(p)) return owner;
  return "unknown";
}

export function namespaceOwner(ns: string): Owner {
  return MESSAGE_NAMESPACE_OWNERS[ns] ?? "unknown";
}
