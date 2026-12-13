/**
 * Turning a model answer into a validated contract value. OWNER: atelier-ai.
 *
 *   1. JSON parse (defensively strips a Markdown fence — strict mode should never produce one)
 *   2. map strict-mode nulls back onto optional fields, trim over-limit strings/arrays (reported)
 *   3. salvage: validate array items one by one and drop only the invalid ones (reported), so one malformed
 *      proposal does not discard a whole review
 *   4. validate the whole value with the zod contract — failure is a typed `schema_invalid`
 */
import { z } from "zod";
import { coerceToSource, summarizeZodError, toStrictJsonSchema, type StrictSchemaPair } from "./codex/strict-schema";
import { AiError } from "./errors";

export interface Dropped {
  path: string;
  /** Machine reason `code[:detail]`, rendered by the UI through messages/<locale>/ai.json → dropped.<code>. */
  reason: string;
}

/** Which arrays to salvage item-by-item; nested specs salvage arrays inside each item first. */
export type SalvageSpec = { [arrayKey: string]: SalvageSpec | true };

const pairs = new WeakMap<z.ZodType, StrictSchemaPair>();

export function strictSchemaFor(schema: z.ZodType): StrictSchemaPair {
  let pair = pairs.get(schema);
  if (!pair) {
    pair = toStrictJsonSchema(schema);
    pairs.set(schema, pair);
  }
  return pair;
}

function unwrapArray(schema: z.ZodType | undefined): z.ZodArray<z.ZodType> | null {
  return schema instanceof z.ZodArray ? (schema as z.ZodArray<z.ZodType>) : null;
}

function salvage(value: unknown, schema: z.ZodType, spec: SalvageSpec, path: string, dropped: Dropped[]): unknown {
  if (!(schema instanceof z.ZodObject) || typeof value !== "object" || value === null || Array.isArray(value)) return value;
  const out: Record<string, unknown> = { ...(value as Record<string, unknown>) };
  for (const [key, nested] of Object.entries(spec)) {
    const list = out[key];
    const arraySchema = unwrapArray((schema.shape as Record<string, z.ZodType>)[key]);
    if (!Array.isArray(list) || !arraySchema) continue;
    const element = arraySchema.element;
    const kept: unknown[] = [];
    list.forEach((item, index) => {
      const itemPath = `${path}${key}[${index}]`;
      const candidate = nested === true ? item : salvage(item, element, nested, `${itemPath}.`, dropped);
      const result = element.safeParse(candidate);
      if (result.success) kept.push(result.data);
      else dropped.push({ path: itemPath, reason: `schema_item_invalid:${summarizeZodError(result.error).slice(0, 160)}` });
    });
    out[key] = kept;
  }
  return out;
}

function parseJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  try {
    return JSON.parse(fenced ? fenced[1] : trimmed);
  } catch {
    throw new AiError("schema_invalid", "The model answer was not valid JSON.", { detail: trimmed.slice(0, 300) });
  }
}

export function parseStructuredOutput<T>(
  text: string,
  schema: z.ZodType<T>,
  salvageSpec: SalvageSpec = {},
): { output: T; dropped: Dropped[] } {
  const raw = parseJson(text);
  const { source } = strictSchemaFor(schema);
  const { value: coerced, notes } = coerceToSource(raw, source);
  const dropped: Dropped[] = notes.map((n) => ({ path: n.path, reason: n.reason }));
  const salvaged = salvage(coerced, schema, salvageSpec, "", dropped);
  const result = schema.safeParse(salvaged);
  if (!result.success) {
    throw new AiError("schema_invalid", "The model answer did not match the task schema.", {
      detail: summarizeZodError(result.error),
    });
  }
  return { output: result.data, dropped };
}
