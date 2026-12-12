import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  changeNoteSchema,
  creativeReviewSchema,
  projectPlanSchema,
  talentMatchSchema,
  type CreativeReview,
} from "@/contracts/ai";
import { coerceToSource, toStrictJsonSchema, type JsonSchema } from "./strict-schema";

const FORBIDDEN = ["oneOf", "allOf", "not", "const", "prefixItems", "minLength", "maxLength", "$schema", "format", "default"];

function isObject(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Walk every sub-schema and assert the strict-mode invariants. */
function assertStrict(node: JsonSchema, path = "$"): void {
  for (const key of FORBIDDEN) expect(node, `${path} has ${key}`).not.toHaveProperty(key);
  if (node.type === "object") {
    expect(node.additionalProperties, `${path}.additionalProperties`).toBe(false);
    const props = node.properties as JsonSchema;
    expect(isObject(props), `${path}.properties`).toBe(true);
    expect([...(node.required as string[])].sort()).toEqual(Object.keys(props).sort());
    for (const [k, v] of Object.entries(props)) assertStrict(v as JsonSchema, `${path}.${k}`);
  }
  if (isObject(node.items)) assertStrict(node.items, `${path}[]`);
  if (Array.isArray(node.anyOf)) node.anyOf.forEach((b, i) => assertStrict(b as JsonSchema, `${path}|${i}`));
}

/** Simulate a strict-mode answer: every optional field present, set to null when absent. */
function fillNulls(value: unknown, schema: JsonSchema): unknown {
  if (Array.isArray(schema.anyOf)) {
    if (value === null || value === undefined) return null;
    const branch = (schema.anyOf as JsonSchema[]).find((b) => {
      if (b.type === "null") return false;
      if (!isObject(value) || !isObject(b.properties)) return true;
      return Object.entries(b.properties).every(
        ([k, p]) => !(isObject(p) && Array.isArray(p.enum) && p.enum.length === 1) || (value as JsonSchema)[k] === p.enum[0],
      );
    });
    return branch ? fillNulls(value, branch) : value;
  }
  if (Array.isArray(value) && isObject(schema.items)) return value.map((v) => fillNulls(v, schema.items as JsonSchema));
  if (isObject(value) && isObject(schema.properties)) {
    const out: Record<string, unknown> = {};
    for (const [k, p] of Object.entries(schema.properties)) out[k] = fillNulls(value[k] ?? null, p as JsonSchema);
    return out;
  }
  return value ?? null;
}

const review: CreativeReview = {
  summary: "Coherent palette; the lining fights the shell.",
  scores: [{ criterionId: "colour_harmony", label: "Colour harmony", score: 4, rationale: "Warm neutrals hold." }],
  observations: [
    {
      id: "o1",
      kind: "issue",
      title: "Lining too saturated",
      detail: "The oxblood lining reads louder than the brief allows.",
      partId: "p2-lining",
      view: "back",
      severity: "medium",
    },
    { id: "o2", kind: "strength", title: "Silhouette", detail: "Clean column.", partId: null, view: null, severity: null },
  ],
  proposals: [
    {
      id: "pr1",
      title: "Mute the lining",
      rationale: "Bring the lining into the brief's earth palette.",
      expectedEffect: "Quieter interior, shell leads.",
      patch: [
        { op: "set_part", partId: "p2-lining", set: { color: "#6b4f3a", roughness: 0.6 } },
        { op: "set_part", partId: "p0-shell", set: { pattern: { scale: 1.2, rotation: 0, offset: [0, 0] } } },
        { op: "clear_part", partId: "p1-collar", fields: ["sheen"] },
        { op: "set_presentation", set: { environment: "daylight", exposure: 1.1 } },
        { op: "set_accessory_visible", accessoryId: "acc-bag", visible: false },
      ],
    },
  ],
  outOfScope: ["Seam allowance and grading need a physical sample."],
};

describe("toStrictJsonSchema", () => {
  for (const [name, schema] of [
    ["creative_review", creativeReviewSchema],
    ["project_plan", projectPlanSchema],
    ["talent_match", talentMatchSchema],
    ["change_note", changeNoteSchema],
  ] as const) {
    it(`produces a strict-mode schema for ${name}`, () => {
      const { strict } = toStrictJsonSchema(schema);
      expect(strict.type).toBe("object");
      assertStrict(strict);
    });
  }

  it("turns optional fields into nullable ones and keeps nullable ones as they are", () => {
    const { strict } = toStrictJsonSchema(
      z.object({ a: z.string().optional(), b: z.number().nullable(), c: z.boolean() }).strict(),
    );
    const props = strict.properties as Record<string, JsonSchema>;
    expect(props.a).toEqual({ anyOf: [{ type: "string" }, { type: "null" }] });
    // zod already emits simple nullables as a type union, which strict mode accepts as-is.
    expect(props.b).toEqual({ type: ["number", "null"] });
    expect(props.c).toEqual({ type: "boolean" });
  });

  it("rewrites discriminated unions, literals and tuples into the strict subset", () => {
    const { strict } = toStrictJsonSchema(
      z
        .object({
          op: z.discriminatedUnion("op", [
            z.object({ op: z.literal("a"), v: z.tuple([z.number(), z.number()]) }).strict(),
            z.object({ op: z.literal("b") }).strict(),
          ]),
        })
        .strict(),
    );
    const op = (strict.properties as Record<string, JsonSchema>).op;
    expect(op.anyOf).toHaveLength(2);
    const first = (op.anyOf as JsonSchema[])[0];
    expect((first.properties as Record<string, JsonSchema>).op).toEqual({ type: "string", enum: ["a"] });
    expect((first.properties as Record<string, JsonSchema>).v).toEqual({
      type: "array",
      items: { type: "number" },
      minItems: 2,
      maxItems: 2,
    });
  });

  it("moves string length limits into the description", () => {
    const { strict } = toStrictJsonSchema(z.object({ s: z.string().min(1).max(10) }).strict());
    expect((strict.properties as Record<string, JsonSchema>).s).toEqual({
      type: "string",
      description: "at most 10 characters; must not be empty",
    });
  });
});

describe("coerceToSource", () => {
  it("round-trips a strict-mode answer back into a valid contract value", () => {
    const { strict, source } = toStrictJsonSchema(creativeReviewSchema);
    const answer = fillNulls(review, strict);
    // The simulated answer is what strict mode would produce: nulls for absent optional fields.
    expect(creativeReviewSchema.safeParse(answer).success).toBe(false);
    const { value, notes } = coerceToSource(answer, source);
    expect(notes).toEqual([]);
    expect(creativeReviewSchema.parse(value)).toEqual(review);
  });

  it("keeps null where the contract allows null", () => {
    const { strict, source } = toStrictJsonSchema(creativeReviewSchema);
    const { value } = coerceToSource(fillNulls(review, strict), source);
    const parsed = creativeReviewSchema.parse(value);
    expect(parsed.observations[1].partId).toBeNull();
  });

  it("trims over-long strings and arrays and reports each trim", () => {
    const { source } = toStrictJsonSchema(creativeReviewSchema);
    const long = { ...review, summary: "word ".repeat(400), outOfScope: Array.from({ length: 8 }, (_, i) => `p${i}`) };
    const { value, notes } = coerceToSource(long, source);
    const parsed = creativeReviewSchema.parse(value);
    expect(parsed.summary.length).toBeLessThanOrEqual(1500);
    expect(parsed.summary.endsWith("…")).toBe(true);
    expect(parsed.outOfScope).toHaveLength(6);
    expect(notes).toEqual([
      { path: "summary", reason: "trimmed:1500" },
      { path: "outOfScope", reason: "over_limit:6" },
    ]);
  });

  it("does not mutate its input", () => {
    const { strict, source } = toStrictJsonSchema(creativeReviewSchema);
    const answer = fillNulls(review, strict);
    const snapshot = JSON.stringify(answer);
    coerceToSource(answer, source);
    expect(JSON.stringify(answer)).toBe(snapshot);
  });
});
