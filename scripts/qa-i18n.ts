/**
 * i18n completeness check: messages/<locale>/<namespace>.json for uz · ru · en, and the keys used in code.
 * OWNER: atelier-qa.
 *
 *   npx tsx scripts/qa-i18n.ts [--json <file>] [--md <file>]
 *
 * Errors (exit code 1)
 *   - a namespace file missing in a locale, or invalid JSON
 *   - key sets that differ between locales; keys containing "." (unreachable in next-intl)
 *   - empty or whitespace-only strings; non-string leaves
 *   - invalid ICU syntax; ICU arguments or rich-text tags that a translation adds (crash at runtime)
 *   - Uzbek oʻ/gʻ or tutuq belgisi typed with an ASCII or curly apostrophe instead of ʻ (U+02BB) / ʼ (U+02BC)
 *   - code calling t("key") for a key or namespace that does not exist in English
 * Warnings
 *   - an ICU argument or tag that a translation drops; Russian plurals without few/many
 *   - uz/ru value identical to English (probably untranslated); Russian text without Cyrillic;
 *     words mixing Latin and Cyrillic letters (homoglyphs); Cyrillic letters in Uzbek Latin;
 *     ʻ/ʼ in unusual positions
 * Info
 *   - dynamic keys in code (t(`steps.${key}`)) that cannot be checked statically
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { LOCALES } from "../src/i18n/config";
import { finding, lineOf, listFiles, printSummary, ROOT, writeOutputs, type Finding } from "./qa-lib";
import { namespaceOwner } from "./qa-owners";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Locale = (typeof LOCALES)[number];

const REF: Locale = "en";
const MESSAGES_DIR = path.join(ROOT, "messages");

/** Proper nouns and codes that legitimately stay the same in every language. */
const SAME_IN_ALL_LOCALES = new Set([
  "ATELIER 3D",
  "ATELIER",
  "GLB",
  "glTF",
  "GLB / glTF",
  "CLO 3D",
  "Blender",
  "Browzwear",
  "UZ",
  "RU",
  "EN",
  "UZ · RU · EN",
  "Codex",
  "SHA-256",
  // Language names are written in their own language in every locale (switcher endonyms).
  "Oʻzbekcha",
  "Русский",
  "English",
  // Keycap names as printed on keyboards in all three markets, and colour-model codes.
  "Command",
  "Control",
  "Option",
  "Shift",
  "Escape",
  "Esc",
  "Backspace",
  "Delete",
  "Enter",
  "Return",
  "Tab",
  "Windows",
  "Alt",
  "Ctrl",
  "Cmd",
  "HEX",
  "RGB",
  "HSL",
  "sRGB",
]);

/** Words a locale legitimately spells like English (loanwords), so "same as English" is not a finding. */
const SAME_AS_ENGLISH: Record<string, Set<string>> = {
  uz: new Set(["Model", "Folio", "Studio", "Atelier", "Brief", "Denim"]),
  ru: new Set([]),
  en: new Set([]),
};

/** The literal (translatable) text of an ICU message: arguments, plural/select syntax and tags removed. */
function literalText(els: MessageFormatElement[]): string {
  let out = "";
  for (const el of els) {
    if (el.type === TYPE.literal) out += el.value;
    else if (el.type === TYPE.tag) out += ` ${literalText(el.children)} `;
    else if (el.type === TYPE.plural || el.type === TYPE.select) {
      for (const o of Object.values(el.options)) out += ` ${literalText(o.value)} `;
    } else out += " ";
  }
  return out.replace(/\s+/g, " ").trim();
}

function translatableText(value: string): string {
  try {
    return literalText(parse(value, { requiresOtherClause: false }));
  } catch {
    return value;
  }
}

const findings: Finding[] = [];
const msgFile = (locale: string, ns: string) => `messages/${locale}/${ns}.json`;

/* ------------------------------------------------------------------ */
/* Load                                                                */
/* ------------------------------------------------------------------ */

function readJsonFiles(locale: string): Map<string, { text: string; data: Json | undefined }> {
  const dir = path.join(MESSAGES_DIR, locale);
  const out = new Map<string, { text: string; data: Json | undefined }>();
  if (!existsSync(dir)) return out;
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const ns = file.slice(0, -5);
    const text = readFileSync(path.join(dir, file), "utf8");
    try {
      out.set(ns, { text, data: JSON.parse(text) as Json });
    } catch (err) {
      out.set(ns, { text, data: undefined });
      findings.push(
        finding({ check: "i18n/json", severity: "error", file: msgFile(locale, ns), message: `invalid JSON: ${(err as Error).message}` }),
      );
    }
  }
  return out;
}

/** Flattens nested objects to dotted keys; returns raw JSON keys that next-intl cannot address. */
function flatten(value: Json, prefix: string, out: Map<string, Json>, badKeys: string[] = []): string[] {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (k === "" || k.includes(".")) badKeys.push(prefix ? `${prefix} → "${k}"` : `"${k}"`);
      flatten(v, prefix ? `${prefix}.${k}` : k, out, badKeys);
    }
  } else {
    out.set(prefix, value);
  }
  return badKeys;
}

function keyLine(text: string, key: string): number | undefined {
  const last = key.split(".").pop() ?? key;
  const idx = text.indexOf(`"${last}"`);
  return idx >= 0 ? lineOf(text, idx) : undefined;
}

const files = new Map<Locale, Map<string, { text: string; data: Json | undefined }>>();
for (const l of LOCALES) files.set(l, readJsonFiles(l));

const namespaces = [...new Set([...files.values()].flatMap((m) => [...m.keys()]))].sort();
const flat = new Map<string, Map<Locale, Map<string, Json>>>(); // ns → locale → key → value

for (const ns of namespaces) {
  const perLocale = new Map<Locale, Map<string, Json>>();
  for (const l of LOCALES) {
    const f = files.get(l)?.get(ns);
    if (!f) {
      findings.push(
        finding({
          check: "i18n/namespace-missing",
          severity: "error",
          file: msgFile(l, ns),
          owner: namespaceOwner(ns),
          message: `namespace "${ns}" exists in ${LOCALES.filter((x) => files.get(x)?.has(ns)).join(", ")} but not in ${l}`,
        }),
      );
      continue;
    }
    if (f.data === undefined) continue;
    if (f.data === null || typeof f.data !== "object" || Array.isArray(f.data)) {
      findings.push(finding({ check: "i18n/json", severity: "error", file: msgFile(l, ns), message: "top level must be an object" }));
      continue;
    }
    const m = new Map<string, Json>();
    for (const bad of flatten(f.data, "", m)) {
      findings.push(
        finding({
          check: "i18n/key-name",
          severity: "error",
          file: msgFile(l, ns),
          message: `key ${bad} is empty or contains "." — next-intl splits keys on ".", so it can never be read`,
        }),
      );
    }
    perLocale.set(l, m);
  }
  flat.set(ns, perLocale);
}

/* ------------------------------------------------------------------ */
/* Per-string checks                                                   */
/* ------------------------------------------------------------------ */

interface IcuInfo {
  args: Set<string>;
  tags: Set<string>;
  plurals: { arg: string; options: string[] }[];
}

function collect(els: MessageFormatElement[], info: IcuInfo): void {
  for (const el of els) {
    switch (el.type) {
      case TYPE.argument:
      case TYPE.number:
      case TYPE.date:
      case TYPE.time:
        info.args.add(el.value);
        break;
      case TYPE.select:
        info.args.add(el.value);
        for (const o of Object.values(el.options)) collect(o.value, info);
        break;
      case TYPE.plural:
        info.args.add(el.value);
        info.plurals.push({ arg: el.value, options: Object.keys(el.options) });
        for (const o of Object.values(el.options)) collect(o.value, info);
        break;
      case TYPE.tag:
        info.tags.add(el.value);
        collect(el.children, info);
        break;
      default:
        break;
    }
  }
}

function icu(value: string): IcuInfo | Error {
  try {
    const info: IcuInfo = { args: new Set(), tags: new Set(), plurals: [] };
    collect(parse(value, { requiresOtherClause: true }), info);
    return info;
  } catch (err) {
    return err as Error;
  }
}

const CYRILLIC = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;
// letter + apostrophe-like character + letter
const APOSTROPHE_IN_WORD = /(\p{L})(['‘’`´ʼʻ])(?=\p{L})/gu;

function checkUzbek(value: string, file: string, key: string, line: number | undefined): void {
  for (const m of value.matchAll(APOSTROPHE_IN_WORD)) {
    const [, prev, ch] = m;
    const og = /[OoGg]/.test(prev);
    const context = value.slice(Math.max(0, (m.index ?? 0) - 6), (m.index ?? 0) + 8);
    if (og) {
      if (ch === "ʻ") continue;
      findings.push(
        finding({
          check: "i18n/uz-apostrophe",
          severity: ch === "ʼ" ? "warning" : "error",
          file,
          line,
          message:
            ch === "ʼ"
              ? `${key}: "${prev}ʼ" uses U+02BC after ${prev}; oʻ/gʻ take ʻ (U+02BB) unless this is a tutuq belgisi`
              : `${key}: "${prev}${ch}" must be "${prev}ʻ" (U+02BB)`,
          snippet: context,
        }),
      );
    } else {
      if (ch === "ʼ") continue;
      findings.push(
        finding({
          check: "i18n/uz-apostrophe",
          severity: ch === "ʻ" ? "warning" : "error",
          file,
          line,
          message:
            ch === "ʻ"
              ? `${key}: ʻ (U+02BB) after "${prev}"; it belongs only in oʻ/gʻ. Tutuq belgisi is ʼ (U+02BC)`
              : `${key}: tutuq belgisi after "${prev}" must be ʼ (U+02BC), not "${ch}"`,
          snippet: context,
        }),
      );
    }
  }
  if (CYRILLIC.test(value)) {
    findings.push(
      finding({ check: "i18n/uz-script", severity: "warning", file, line, message: `${key}: Cyrillic letters in Uzbek Latin text`, snippet: value }),
    );
  }
}

function mixedScriptWords(value: string): string[] {
  return value.split(/[^\p{L}\p{M}]+/u).filter((w) => w && CYRILLIC.test(w) && LATIN.test(w));
}

for (const [ns, perLocale] of flat) {
  const ref = perLocale.get(REF);
  // key parity
  const allKeys = new Set([...perLocale.values()].flatMap((m) => [...m.keys()]));
  for (const key of [...allKeys].sort()) {
    for (const l of LOCALES) {
      const m = perLocale.get(l);
      if (!m || m.has(key)) continue;
      const presentIn = LOCALES.filter((x) => perLocale.get(x)?.has(key));
      findings.push(
        finding({
          check: "i18n/key-missing",
          severity: "error",
          file: msgFile(l, ns),
          message: `"${ns}.${key}" is missing in ${l} (present in ${presentIn.join(", ")})`,
        }),
      );
    }
  }

  for (const l of LOCALES) {
    const m = perLocale.get(l);
    if (!m) continue;
    const file = msgFile(l, ns);
    const text = files.get(l)?.get(ns)?.text ?? "";
    for (const [key, value] of m) {
      const line = keyLine(text, key);
      if (typeof value !== "string") {
        findings.push(
          finding({ check: "i18n/non-string", severity: "error", file, line, message: `${ns}.${key}: expected a string, got ${Array.isArray(value) ? "array" : typeof value}` }),
        );
        continue;
      }
      if (value.trim() === "") {
        findings.push(finding({ check: "i18n/empty", severity: "error", file, line, message: `${ns}.${key}: empty string` }));
        continue;
      }
      if (value !== value.trim()) {
        findings.push(finding({ check: "i18n/whitespace", severity: "warning", file, line, message: `${ns}.${key}: leading or trailing whitespace` }));
      }
      if (/\b(TODO|FIXME|TBD|lorem ipsum)\b/i.test(value) || /coming soon/i.test(value)) {
        findings.push(finding({ check: "i18n/placeholder-copy", severity: "error", file, line, message: `${ns}.${key}: placeholder copy`, snippet: value }));
      }
      const parsed = icu(value);
      if (parsed instanceof Error) {
        findings.push(
          finding({ check: "i18n/icu-syntax", severity: "error", file, line, message: `${ns}.${key}: invalid ICU message (${parsed.message})`, snippet: value }),
        );
      } else if (l !== REF) {
        const refValue = ref?.get(key);
        const refInfo = typeof refValue === "string" ? icu(refValue) : undefined;
        if (refInfo && !(refInfo instanceof Error)) {
          const extraArgs = [...parsed.args].filter((a) => !refInfo.args.has(a));
          const missingArgs = [...refInfo.args].filter((a) => !parsed.args.has(a));
          const extraTags = [...parsed.tags].filter((a) => !refInfo.tags.has(a));
          const missingTags = [...refInfo.tags].filter((a) => !parsed.tags.has(a));
          if (extraArgs.length || extraTags.length) {
            findings.push(
              finding({
                check: "i18n/icu-args",
                severity: "error",
                file,
                line,
                message: `${ns}.${key}: ${[...extraArgs.map((a) => `{${a}}`), ...extraTags.map((t) => `<${t}>`)].join(", ")} not in English: the caller never passes it, so the message fails at runtime`,
              }),
            );
          }
          if (missingArgs.length || missingTags.length) {
            findings.push(
              finding({
                check: "i18n/icu-args",
                severity: "warning",
                file,
                line,
                message: `${ns}.${key}: drops ${[...missingArgs.map((a) => `{${a}}`), ...missingTags.map((t) => `<${t}>`)].join(", ")} that English uses`,
              }),
            );
          }
        }
        if (l === "ru") {
          for (const p of parsed.plurals) {
            const exactOnly = p.options.every((o) => o.startsWith("=") || o === "other");
            if (!exactOnly && !(p.options.includes("few") && p.options.includes("many"))) {
              findings.push(
                finding({
                  check: "i18n/ru-plural",
                  severity: "warning",
                  file,
                  line,
                  message: `${ns}.${key}: Russian plural {${p.arg}} needs one/few/many/other (has ${p.options.join(", ")})`,
                }),
              );
            }
          }
        }
        const literal = translatableText(value);
        if (typeof refValue === "string" && value === refValue && LATIN.test(literal) && !SAME_IN_ALL_LOCALES.has(literal)) {
          const words = (literal.match(/\p{L}{4,}/gu) ?? []).filter(
            (w) => !SAME_IN_ALL_LOCALES.has(w) && !SAME_AS_ENGLISH[l]?.has(w),
          );
          if (words.length > 0) {
            findings.push(
              finding({ check: "i18n/untranslated", severity: "warning", file, line, message: `${ns}.${key}: same as English`, snippet: value }),
            );
          }
        }
      }
      if (l === "uz" && !SAME_IN_ALL_LOCALES.has(value.trim())) checkUzbek(value, file, `${ns}.${key}`, line);
      const ruLiteral = l === "ru" ? translatableText(value) : "";
      if (l === "ru" && !CYRILLIC.test(ruLiteral) && /\p{L}{3,}/u.test(ruLiteral) && !SAME_IN_ALL_LOCALES.has(ruLiteral)) {
        const latinWords = (ruLiteral.match(/\p{Script=Latin}{3,}/gu) ?? []).filter((w) => !SAME_IN_ALL_LOCALES.has(w));
        if (latinWords.length > 0 && (typeof ref?.get(key) !== "string" || ref?.get(key) !== value)) {
          findings.push(
            finding({ check: "i18n/ru-script", severity: "warning", file, line, message: `${ns}.${key}: Russian text without Cyrillic`, snippet: value }),
          );
        }
      }
      const mixed = mixedScriptWords(value);
      if (mixed.length > 0) {
        findings.push(
          finding({
            check: "i18n/mixed-script",
            severity: "warning",
            file,
            line,
            message: `${ns}.${key}: word(s) mixing Latin and Cyrillic letters (homoglyphs): ${mixed.join(", ")}`,
          }),
        );
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Keys used in code                                                   */
/* ------------------------------------------------------------------ */

const enNamespaces = new Map<string, Map<string, Json>>();
for (const [ns, perLocale] of flat) {
  const m = perLocale.get(REF);
  if (m) enNamespaces.set(ns, m);
}

/** Does `fullKey` ("ns.a.b") resolve to a string leaf (or, with allowObject, to any subtree)? */
function resolves(fullKey: string, allowObject: boolean): "ok" | "no-namespace" | "no-key" {
  const [ns, ...rest] = fullKey.split(".");
  const m = enNamespaces.get(ns);
  if (!m) return "no-namespace";
  const key = rest.join(".");
  if (!key) return allowObject ? "ok" : "no-key";
  if (m.has(key)) return "ok";
  if (allowObject && [...m.keys()].some((k) => k.startsWith(`${key}.`))) return "ok";
  return "no-key";
}

const TRANSLATOR_FACTORIES = new Set(["useTranslations", "getTranslations"]);
const TRANSLATOR_METHODS = new Set(["rich", "markup", "raw", "has"]);

function unwrap(node: ts.Expression): ts.Expression {
  let n = node;
  while (ts.isAwaitExpression(n) || ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n)) {
    n = n.expression;
  }
  return n;
}

/** Namespace argument of useTranslations/getTranslations: string → ns, undefined → root, null → not static. */
function namespaceArg(call: ts.CallExpression): string | undefined | null {
  const arg = call.arguments[0];
  if (!arg) return undefined;
  if (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg)) return arg.text;
  if (ts.isObjectLiteralExpression(arg)) {
    const prop = arg.properties.find(
      (p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText() === "namespace",
    );
    if (!prop) return undefined;
    const init = prop.initializer;
    if (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) return init.text;
    return null;
  }
  return null;
}

function isScope(node: ts.Node): boolean {
  return ts.isSourceFile(node) || ts.isFunctionLike(node) || ts.isBlock(node) || ts.isModuleBlock(node);
}

const codeFiles = listFiles(["src"], [".ts", ".tsx"]).filter((f) => !/\.(test|spec)\.tsx?$/.test(f));
let checkedCalls = 0;

for (const file of codeFiles) {
  const text = readFileSync(path.join(ROOT, file), "utf8");
  if (!/useTranslations|getTranslations/.test(text)) continue;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const bindings = new Map<ts.Node, Map<string, string | null>>(); // scope → name → namespace ("" = root, null = dynamic)

  const scopeOf = (node: ts.Node): ts.Node => {
    let n: ts.Node | undefined = node.parent;
    while (n && !isScope(n)) n = n.parent;
    return n ?? sf;
  };
  const lookup = (node: ts.Node, name: string): string | null | undefined => {
    let n: ts.Node | undefined = node;
    while (n) {
      if (isScope(n)) {
        const b = bindings.get(n);
        if (b?.has(name)) return b.get(name);
      }
      n = n.parent;
    }
    return undefined;
  };

  // pass 1: translator bindings
  const bind = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isIdentifier(node.name)) {
      const init = unwrap(node.initializer);
      if (ts.isCallExpression(init) && ts.isIdentifier(init.expression) && TRANSLATOR_FACTORIES.has(init.expression.text)) {
        const ns = namespaceArg(init);
        const scope = scopeOf(node);
        if (!bindings.has(scope)) bindings.set(scope, new Map());
        bindings.get(scope)!.set(node.name.text, ns === undefined ? "" : ns);
        if (typeof ns === "string" && ns) {
          const r = resolves(ns, true);
          if (r !== "ok") {
            findings.push(
              finding({
                check: "i18n/code-namespace",
                severity: "error",
                file,
                line: sf.getLineAndCharacterOfPosition(init.getStart()).line + 1,
                message: `${init.expression.text}("${ns}"): ${r === "no-namespace" ? `namespace "${ns.split(".")[0]}" has no messages/en file` : `"${ns}" does not exist in English messages`}`,
              }),
            );
          }
        }
      }
    }
    ts.forEachChild(node, bind);
  };
  bind(sf);

  // pass 2: calls
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      let name: string | undefined;
      let method: string | undefined;
      if (ts.isIdentifier(node.expression)) name = node.expression.text;
      else if (
        ts.isPropertyAccessExpression(node.expression) &&
        ts.isIdentifier(node.expression.expression) &&
        TRANSLATOR_METHODS.has(node.expression.name.text)
      ) {
        name = node.expression.expression.text;
        method = node.expression.name.text;
      }
      const ns = name ? lookup(node, name) : undefined;
      if (name && ns !== undefined && ns !== null && method !== "has") {
        const arg = node.arguments[0];
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) {
          checkedCalls++;
          const full = ns ? `${ns}.${arg.text}` : arg.text;
          const r = resolves(full, method === "raw");
          if (r !== "ok") {
            findings.push(
              finding({
                check: "i18n/code-key",
                severity: "error",
                file,
                line,
                message: `${name}${method ? `.${method}` : ""}("${arg.text}") → "${full}" ${r === "no-namespace" ? "uses a namespace with no messages/en file" : "is not in English messages"}: the UI shows the raw key`,
              }),
            );
          }
        } else if (arg) {
          const prefix = ts.isTemplateExpression(arg) ? arg.head.text.replace(/\.$/, "") : "";
          const full = [ns, prefix].filter(Boolean).join(".");
          const r = full ? resolves(full, true) : "ok";
          findings.push(
            finding({
              check: "i18n/code-dynamic-key",
              severity: r === "ok" ? "info" : "error",
              file,
              line,
              message:
                r === "ok"
                  ? `dynamic key ${name}(${arg.getText(sf).slice(0, 60)}) under "${full || "(root)"}": check that every value has a message`
                  : `dynamic key ${name}(${arg.getText(sf).slice(0, 60)}): prefix "${full}" does not exist in English messages`,
            }),
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

/* ------------------------------------------------------------------ */
/* Output                                                              */
/* ------------------------------------------------------------------ */

const keyCount = [...flat.values()].reduce((n, m) => n + (m.get(REF)?.size ?? 0), 0);
console.log(
  `i18n: ${namespaces.length} namespaces (${namespaces.join(", ") || "none"}), ${keyCount} English keys, ${checkedCalls} static t() calls checked`,
);
printSummary("qa-i18n", findings);
writeOutputs("i18n completeness (scripts/qa-i18n.ts)", findings);
process.exitCode = findings.some((f) => f.severity === "error") ? 1 : 0;
