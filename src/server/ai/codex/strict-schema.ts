/**
 * zod → JSON Schema for Codex `--output-schema` (OpenAI structured outputs, strict mode), plus the inverse
 * step that maps a strict-mode answer back onto the zod contract. OWNER: atelier-ai.
 *
 * Strict mode requires: every object `additionalProperties: false` and *all* properties listed in
 * `required` (optional fields become nullable), no `oneOf`/`prefixItems`/`const`, and only the supported
 * validation keywords. We therefore keep the zod-generated schema (the "source") to undo the
 * transformation on the way back: nulls in originally-optional fields are removed, over-long strings and
 * over-long arrays (whose limits strict mode cannot express) are trimmed and every trim is reported.
 */
import { z } from "zod";

export type JsonSchema = { [key: string]: unknown };

/** Keywords strict mode accepts. Anything else is removed (length limits are moved into `description`). */
const STRICT_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "anyOf",
  "enum",
  "pattern",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minItems",
  "maxItems",
  "description",
  "$ref",
  "$defs",
]);

export interface StrictSchemaPair {
  /** What Codex receives (strict-mode compatible). */
  strict: JsonSchema;
  /** zod's own JSON Schema, used to map answers back (`coerceToSource`). */
  source: JsonSchema;
}

export function toStrictJsonSchema(schema: z.ZodType): StrictSchemaPair {
  const source = z.toJSONSchema(schema, { io: "output", unrepresentable: "throw" }) as JsonSchema;
  const strict = strictify(source);
  if (strict.type !== "object") throw new Error("Structured output root must be an object schema");
  return { strict, source };
}

function isObject(value: unknown): value is JsonSchema {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function allowsNull(schema: JsonSchema): boolean {
  if (schema.type === "null") return true;
  if (Array.isArray(schema.type) && schema.type.includes("null")) return true;
  if (Array.isArray(schema.enum) && schema.enum.includes(null)) return true;
  if (Array.isArray(schema.anyOf)) return schema.anyOf.some((s) => isObject(s) && allowsNull(s));
  return false;
}

function nullable(schema: JsonSchema): JsonSchema {
  if (allowsNull(schema)) return schema;
  if (Array.isArray(schema.anyOf)) return { ...schema, anyOf: [...schema.anyOf, { type: "null" }] };
  const { description, ...rest } = schema;
  return description === undefined
    ? { anyOf: [rest, { type: "null" }] }
    : { description, anyOf: [rest, { type: "null" }] };
}

function strictify(input: JsonSchema): JsonSchema {
  const node: JsonSchema = { ...input };

  if (Array.isArray(node.oneOf)) {
    node.anyOf = [...(Array.isArray(node.anyOf) ? node.anyOf : []), ...node.oneOf];
    delete node.oneOf;
  }
  if ("const" in node) {
    node.enum = [node.const];
    delete node.const;
  }

  if (Array.isArray(node.prefixItems)) {
    const members = node.prefixItems.filter(isObject).map(strictify);
    const unique = [...new Map(members.map((m) => [JSON.stringify(m), m])).values()];
    node.items = unique.length === 1 ? unique[0] : { anyOf: unique };
    node.minItems = node.prefixItems.length;
    node.maxItems = node.prefixItems.length;
    delete node.prefixItems;
  } else if (isObject(node.items)) {
    node.items = strictify(node.items);
  } else if (node.items === false || node.items === true) {
    delete node.items;
  }

  const hints: string[] = [];
  if (typeof node.maxLength === "number") hints.push(`at most ${node.maxLength} characters`);
  if (typeof node.minLength === "number" && node.minLength > 0) hints.push("must not be empty");
  if (hints.length > 0) {
    node.description = [typeof node.description === "string" ? node.description : null, hints.join("; ")]
      .filter(Boolean)
      .join(" — ");
  }

  if (node.type === "object" || isObject(node.properties)) {
    const props = isObject(node.properties) ? node.properties : {};
    const required = new Set(Array.isArray(node.required) ? (node.required as string[]) : []);
    const out: JsonSchema = {};
    for (const [key, value] of Object.entries(props)) {
      if (!isObject(value)) throw new Error(`Unsupported schema for property "${key}"`);
      const converted = strictify(value);
      out[key] = required.has(key) ? converted : nullable(converted);
    }
    node.type = "object";
    node.properties = out;
    node.required = Object.keys(out);
    node.additionalProperties = false;
  }

  if (Array.isArray(node.anyOf)) node.anyOf = node.anyOf.filter(isObject).map(strictify);
  if (isObject(node.$defs)) {
    node.$defs = Object.fromEntries(
      Object.entries(node.$defs).map(([k, v]) => [k, isObject(v) ? strictify(v) : v]),
    );
  }

  for (const key of Object.keys(node)) if (!STRICT_KEYWORDS.has(key)) delete node[key];
  return node;
}

/* ------------------------------------------------------------------ */
/* Answer → contract                                                   */
/* ------------------------------------------------------------------ */

export interface CoercionNote {
  path: string;
  /** Machine code: `trimmed:<max>` (string shortened) or `over_limit:<max>` (array shortened). */
  reason: string;
}

function joinPath(base: string, key: string | number): string {
  if (typeof key === "number") return `${base}[${key}]`;
  return base ? `${base}.${key}` : key;
}

function trimText(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, Math.max(0, max - 1));
  const cut = slice.lastIndexOf(" ");
  return `${(cut > max * 0.6 ? slice.slice(0, cut) : slice).trimEnd()}…`;
}

function branchMatches(branch: JsonSchema, value: unknown): boolean {
  if (value === null) return allowsNull(branch);
  const types = Array.isArray(branch.type) ? (branch.type as string[]) : typeof branch.type === "string" ? [branch.type] : [];
  const accepts = (t: string) => types.length === 0 || types.includes(t);
  if (types.length === 1 && types[0] === "null") return false;
  if (isObject(value)) {
    if (!accepts("object")) return false;
    const props = isObject(branch.properties) ? branch.properties : {};
    for (const [key, prop] of Object.entries(props)) {
      if (!isObject(prop)) continue;
      if ("const" in prop && value[key] !== prop.const) return false;
      if (Array.isArray(prop.enum) && prop.enum.length === 1 && value[key] !== prop.enum[0]) return false;
    }
    return true;
  }
  if (Array.isArray(value)) return accepts("array");
  if (typeof value === "string") return accepts("string");
  if (typeof value === "number") return accepts("number") || accepts("integer");
  if (typeof value === "boolean") return accepts("boolean");
  return true;
}

/**
 * Map a strict-mode answer back onto the zod-generated source schema: remove `null` from fields that were
 * optional (zod would reject null there), trim strings/arrays that exceed limits strict mode could not
 * express, and report each trim. Returns a new value; the input is not mutated.
 */
export function coerceToSource(
  value: unknown,
  source: JsonSchema,
  path = "",
  notes: CoercionNote[] = [],
): { value: unknown; notes: CoercionNote[] } {
  const walk = (v: unknown, s: JsonSchema, p: string): unknown => {
    const variants = Array.isArray(s.anyOf) ? s.anyOf : Array.isArray(s.oneOf) ? s.oneOf : null;
    if (variants) {
      const branch = variants.filter(isObject).find((b) => branchMatches(b, v));
      return branch ? walk(v, branch, p) : v;
    }
    if (typeof v === "string" && typeof s.maxLength === "number" && v.length > s.maxLength) {
      notes.push({ path: p, reason: `trimmed:${s.maxLength}` });
      return trimText(v, s.maxLength);
    }
    if (Array.isArray(v)) {
      let list = v;
      if (typeof s.maxItems === "number" && list.length > s.maxItems) {
        notes.push({ path: p, reason: `over_limit:${s.maxItems}` });
        list = list.slice(0, s.maxItems);
      }
      const prefix = Array.isArray(s.prefixItems) ? s.prefixItems : null;
      return list.map((item, i) => {
        const itemSchema = prefix ? prefix[i] : s.items;
        return isObject(itemSchema) ? walk(item, itemSchema, joinPath(p, i)) : item;
      });
    }
    if (isObject(v) && isObject(s.properties)) {
      const required = new Set(Array.isArray(s.required) ? (s.required as string[]) : []);
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(v)) {
        const propSchema = s.properties[key];
        if (!isObject(propSchema)) {
          out[key] = item; // unknown keys are left for zod (.strict()) to reject
          continue;
        }
        if (item === null && !required.has(key) && !allowsNull(propSchema)) continue;
        out[key] = walk(item, propSchema, joinPath(p, key));
      }
      return out;
    }
    return v;
  };
  return { value: walk(value, source, path), notes };
}

/** Human-readable one-line summary of a zod error (for logs and `dropped` details; never shown raw to users). */
export function summarizeZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 4)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
}
