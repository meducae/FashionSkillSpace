/**
 * Guards for the product-owned label namespaces (messages/<locale>/{roles,skills}.json):
 * every contract id has a label in every locale, locales have identical key sets,
 * and Uzbek Latin uses ʻ (U+02BB) / ʼ (U+02BC) instead of ASCII or typographic apostrophes.
 * OWNER: atelier-product.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CAPABILITIES, PROJECT_ROLES } from "@/contracts/roles";
import { SKILLS, SKILL_BANDS } from "@/contracts/skills";

const LOCALES = ["en", "ru", "uz"] as const;
type Json = Record<string, unknown>;

function load(locale: string, ns: "roles" | "skills"): Json {
  const file = path.join(process.cwd(), "messages", locale, `${ns}.json`);
  return JSON.parse(readFileSync(file, "utf8")) as Json;
}

function get(obj: Json, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Json)[k] : undefined), obj);
}

function leafKeys(obj: unknown, prefix = ""): string[] {
  if (!obj || typeof obj !== "object") return [prefix];
  return Object.entries(obj as Json).flatMap(([k, v]) => leafKeys(v, prefix ? `${prefix}.${k}` : k));
}

function leafValues(obj: unknown): string[] {
  if (typeof obj === "string") return [obj];
  if (!obj || typeof obj !== "object") return [];
  return Object.values(obj as Json).flatMap(leafValues);
}

const nonEmpty = (v: unknown) => typeof v === "string" && v.trim().length > 0;

describe.each(LOCALES)("labels (%s)", (locale) => {
  const roles = load(locale, "roles");
  const skills = load(locale, "skills");

  it("labels every project role", () => {
    for (const role of PROJECT_ROLES) {
      for (const field of ["name", "short", "responsibility", "contribution"]) {
        expect(nonEmpty(get(roles, `roles.${role}.${field}`)), `roles.${role}.${field}`).toBe(true);
      }
      const short = get(roles, `roles.${role}.short`) as string;
      expect(short.length, `roles.${role}.short "${short}" must stay ≤ 14 chars`).toBeLessThanOrEqual(14);
    }
  });

  it("explains every capability (dotted ids are nested objects for next-intl)", () => {
    for (const cap of CAPABILITIES) expect(nonEmpty(get(roles, `capabilities.${cap}`)), cap).toBe(true);
  });

  it("labels every skill and band", () => {
    expect(nonEmpty(get(skills, "skills.method"))).toBe(true);
    for (const skill of SKILLS) {
      for (const field of ["name", "description", "evidence"]) {
        expect(nonEmpty(get(skills, `skills.${skill}.${field}`)), `skills.${skill}.${field}`).toBe(true);
      }
    }
    for (const band of SKILL_BANDS) {
      for (const field of ["name", "meaning"]) {
        expect(nonEmpty(get(skills, `skills.bands.${band}.${field}`)), `skills.bands.${band}.${field}`).toBe(true);
      }
    }
  });

  it("has exactly the same keys as English", () => {
    for (const ns of ["roles", "skills"] as const) {
      expect(leafKeys(load(locale, ns)).sort()).toEqual(leafKeys(load("en", ns)).sort());
    }
  });
});

describe("Uzbek orthography", () => {
  const values = [...leafValues(load("uz", "roles")), ...leafValues(load("uz", "skills"))];

  it("uses no ASCII, typographic or backtick apostrophes", () => {
    for (const v of values) expect(v, v).not.toMatch(/['‘’`]/);
  });

  it("writes oʻ and gʻ with U+02BB", () => {
    for (const v of values) expect(v, v).not.toMatch(/[oOgG][ʼ'’]/);
  });
});
