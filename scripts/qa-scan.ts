/**
 * Static scan of product code for rule violations from AGENTS.md and the brief. OWNER: atelier-qa.
 *
 *   npx tsx scripts/qa-scan.ts [--json <file>] [--md <file>]
 *
 * Checks (TypeScript AST for .ts/.tsx, text for .css):
 *   ui/hardcoded-text      JSX text or user-facing attributes (aria-label, title, placeholder, alt, label…) with
 *                          literal words instead of next-intl messages
 *   ui/raw-colour          hex/rgb/hsl/oklch colours in UI code or CSS outside src/styles (tokens only)
 *   ui/default-palette     Tailwind default palette/radius/shadow/font classes (removed on purpose → no CSS)
 *   ui/raw-radius          radius not from identity's token set: arbitrary rounded-[…], unknown rounded-<name>,
 *                          inline borderRadius values, raw border-radius in CSS outside src/styles (design-system §5)
 *   ui/emoji               emoji in UI code or messages (no emoji as icons)
 *   ui/gradient, ui/glass, ui/purple   for design review (random gradients, glassmorphism, purple "AI")
 *   ui/icon-source         icon libraries imported outside src/icons; inline <svg> outside src/icons and src/three
 *   ui/font-source         next/font or font-family outside src/styles
 *   ui/dead-control        empty handlers, href="#", javascript: URLs, permanently disabled controls
 *   ui/native-dialog       alert/confirm/prompt
 *   code/placeholder       TODO, FIXME, XXX, HACK, "coming soon", lorem ipsum
 *   code/console-log       console.log/debug/info in src
 *   sec/*                  dangerouslySetInnerHTML, eval/new Function, client code importing server modules or
 *                          reading non-public env vars, mutating route handlers without a visible Origin check,
 *                          zod validation or authorisation, raw SQL interpolation, fs/path use in route handlers
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { finding, lineOf, listFiles, printSummary, ROOT, writeOutputs, type Finding, type Severity } from "./qa-lib";

const findings: Finding[] = [];

const isTest = (f: string) => /\.(test|spec)\.tsx?$/.test(f) || f.startsWith("e2e/");
/** UI code: where tokens, i18n and the visual rules apply. */
const isUi = (f: string) =>
  /^src\/(features|ui|icons)\//.test(f) || (/^src\/app\//.test(f) && !/^src\/app\/api\//.test(f));
const isInternalRoute = (f: string) => /^src\/app\/internal\//.test(f);
/** Attribution pages quote third-party names and licence ids verbatim (they are not translatable copy). */
const isAttribution = (f: string) => /^src\/(app|features)\/credits\//.test(f);
const isStyles = (f: string) => f.startsWith("src/styles/");

/* ------------------------------------------------------------------ */
/* Patterns                                                            */
/* ------------------------------------------------------------------ */

const USER_FACING_ATTR =
  /^(aria-(label|description|roledescription|valuetext|placeholder|braillelabel)|title|placeholder|alt|label|description|tooltip|heading|caption|summary|hint|errorMessage|emptyMessage|emptyState|helperText|confirmLabel|cancelLabel|[a-z]+(Label|Text|Title|Message|Description))$/;

/** Text allowed to appear literally in UI (brand, locale codes, keyboard glyphs, punctuation). */
const ALLOWED_TEXT = [
  /^atelier( 3d)?$/i, // brand wordmark
  /^3D$/,
  /^(UZ|RU|EN)$/,
  /^#[0-9a-fA-F]{3,8}$/, // a hex value shown as a format example (colour inputs)
  /^[⌘⇧⌥⌃]*[A-Z0-9?/[\]]$/, // single keycap, optionally with modifier glyphs
  /^[\p{P}\p{S}\p{N}\s×·—–→←↑↓]+$/u, // no letters at all
];

const RAW_COLOUR_IN_STRING =
  /(^#[0-9a-fA-F]{3,8}$)|(\[#[0-9a-fA-F]{3,8}\])|(#[0-9a-fA-F]{6}\b)|\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/;
const RAW_COLOUR_IN_CSS = /#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/g;

const PALETTE =
  "slate|gray|grey|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white";
const DEFAULT_PALETTE_CLASS = new RegExp(
  `(?:^|[\\s"'\`:])((?:bg|text|border(?:-[trblxy])?|ring|ring-offset|fill|stroke|from|via|to|outline|decoration|divide|placeholder|caret|accent|shadow)-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/\\d{1,3})?)(?=$|[\\s"'\`])`,
  "g",
);
const REMOVED_THEME_CLASS =
  /(?:^|[\s"'`:])((?:rounded(?:-[trbl]{1,2}|-[se][se]?)?-(?:md|lg|xl|2xl|3xl|4xl))|(?:shadow-(?:2xs|xs|sm|md|lg|xl|2xl))|(?:inset-shadow-\w+)|(?:drop-shadow-(?:xs|sm|md|lg|xl|2xl))|(?:font-(?:sans|serif)))(?=$|[\s"'`])/g;

const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}️/u;
const GRADIENT = /\b(bg-(gradient|linear|radial|conic)-|linear-gradient\(|radial-gradient\(|conic-gradient\()/;
const GLASS = /\b(backdrop-blur|backdrop-filter|backdrop-saturate)/;
const PURPLE = /\b(purple|violet|fuchsia|indigo)\b/i;
const DEV_MARKERS = /\b(TODO|FIXME|XXX|HACK)\b/g; // case-sensitive: "todo" is a task status value
const PLACEHOLDER_COPY = /coming soon|lorem ipsum/gi;
/** Temporary dev stubs (e.g. src/features/workspace/dev/) are tracked until deleted, not gated. */
const isDevStub = (f: string) => /\/(dev|specimen)\//.test(f);

const ICON_LIBS =
  /^(lucide-react|lucide|@heroicons\/|react-icons|@tabler\/icons|@phosphor-icons\/|phosphor-react|@radix-ui\/react-icons|iconoir-react|@remixicon\/|remixicon|react-feather|@fortawesome\/|@mui\/icons-material)/;

/* ------------------------------------------------------------------ */
/* TS/TSX scan                                                         */
/* ------------------------------------------------------------------ */

function add(
  file: string,
  sf: ts.SourceFile | null,
  node: ts.Node | number,
  check: string,
  severity: Severity,
  message: string,
  snippet?: string,
) {
  const line =
    typeof node === "number"
      ? node
      : sf
        ? sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        : undefined;
  const sev: Severity = isDevStub(file) && check.startsWith("ui/") ? "info" : severity;
  findings.push(finding({ check, severity: sev, file, line, message: isDevStub(file) && sev !== severity ? `[dev stub] ${message}` : message, snippet }));
}

function jsxTagName(node: ts.Node): string | undefined {
  let n: ts.Node | undefined = node.parent;
  while (n && !ts.isJsxElement(n) && !ts.isJsxSelfClosingElement(n)) n = n.parent;
  if (!n) return undefined;
  const tag = ts.isJsxElement(n) ? n.openingElement.tagName : n.tagName;
  return tag.getText();
}

function isEmptyFunction(expr: ts.Expression): boolean {
  if (!ts.isArrowFunction(expr) && !ts.isFunctionExpression(expr)) return false;
  const body = expr.body;
  if (ts.isBlock(body)) return body.statements.length === 0;
  return (
    body.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isIdentifier(body) && body.text === "undefined") ||
    // `() => void 0` does nothing; `() => void doSomething()` discards a promise and is real work.
    (ts.isVoidExpression(body) && ts.isLiteralExpression(body.expression))
  );
}

function scanTs(file: string, text: string): void {
  if (isUi(file)) {
    for (const m of text.matchAll(/\bborderRadius\s*:\s*(?!["'`]?var\(--radius-)(?:\d|["'`][^"'`\n]*\d)/g)) {
      add(file, null, lineOf(text, m.index ?? 0), "ui/raw-radius", "error", "inline borderRadius value: use a radius token (var(--radius-*))");
    }
  }
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ui = isUi(file);
  const internal = isInternalRoute(file);
  const isClient = /^\s*(["'])use client\1/.test(text.replace(/^(\s*\/\*[\s\S]*?\*\/|\s*\/\/[^\n]*\n)*/, ""));
  const textSeverity: Severity = internal || isAttribution(file) ? "info" : "error";
  // Names declared in this file (a local `confirm` function is not window.confirm).
  const locallyDeclared = new Set<string>();
  const collect = (n: ts.Node) => {
    if ((ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n) || ts.isParameter(n)) && n.name && ts.isIdentifier(n.name)) {
      locallyDeclared.add(n.name.text);
    }
    ts.forEachChild(n, collect);
  };
  collect(sf);

  const visit = (node: ts.Node) => {
    // --- imports
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const mod = node.moduleSpecifier.text;
      if (ICON_LIBS.test(mod) && !file.startsWith("src/icons/")) {
        add(file, sf, node, "ui/icon-source", "error", `imports icons from "${mod}"; icons come only from src/icons`);
      }
      if (/^next\/font\//.test(mod) && file !== "src/styles/fonts.ts") {
        add(file, sf, node, "ui/font-source", "error", `imports "${mod}"; fonts come only from src/styles/fonts.ts`);
      }
      if (isClient && (/^@\/server(\/|$)/.test(mod) || mod === "server-only" || /^node:/.test(mod) || mod === "better-sqlite3")) {
        add(file, sf, node, "sec/client-imports-server", "error", `"use client" file imports server-only module "${mod}"`);
      }
    }

    // --- JSX text
    if (ts.isJsxText(node) && ui) {
      const raw = node.getText(sf).replace(/\s+/g, " ").trim();
      if (raw && /\p{L}/u.test(raw) && !ALLOWED_TEXT.some((re) => re.test(raw))) {
        const tag = jsxTagName(node);
        const letters = raw.replace(/[^\p{L}]/gu, "");
        // A lone letter next to an expression ("V{n}", "· V") is notation, not copy: track it, do not gate on it.
        const sev: Severity = letters.length <= 1 ? "info" : tag === "kbd" || raw.length <= 2 ? "warning" : textSeverity;
        add(file, sf, node, "ui/hardcoded-text", sev, `literal text in <${tag ?? "?"}>`, raw);
      }
      if (EMOJI.test(raw)) add(file, sf, node, "ui/emoji", "error", "emoji in UI text", raw);
    }

    // --- JSX attributes
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(sf);
      const init = node.initializer;
      const literal =
        init && ts.isStringLiteral(init)
          ? init.text
          : init && ts.isJsxExpression(init) && init.expression && (ts.isStringLiteral(init.expression) || ts.isNoSubstitutionTemplateLiteral(init.expression))
            ? init.expression.text
            : undefined;
      if (ui && literal !== undefined && USER_FACING_ATTR.test(name) && /\p{L}/u.test(literal) && !ALLOWED_TEXT.some((re) => re.test(literal.trim()))) {
        add(file, sf, node, "ui/hardcoded-text", textSeverity, `literal ${name}="${literal.slice(0, 60)}"`);
      }
      if (name === "href" && literal !== undefined && (literal === "#" || literal === "" || /^javascript:/i.test(literal))) {
        add(file, sf, node, "ui/dead-control", "error", `href="${literal}" goes nowhere`);
      }
      if (/^on[A-Z]/.test(name) && init && ts.isJsxExpression(init) && init.expression && isEmptyFunction(init.expression)) {
        add(file, sf, node, "ui/dead-control", "error", `${name} handler does nothing`, init.expression.getText(sf));
      }
      if (
        (name === "disabled" || name === "isDisabled" || name === "aria-disabled") &&
        (init === undefined || (ts.isJsxExpression(init) && init.expression?.kind === ts.SyntaxKind.TrueKeyword) || (literal === "true"))
      ) {
        add(file, sf, node, "ui/dead-control", internal ? "info" : "warning", `control is always ${name}: if it is not built, do not show it`);
      }
      if (name === "dangerouslySetInnerHTML") {
        add(file, sf, node, "sec/inner-html", "warning", "dangerouslySetInnerHTML: confirm the HTML is sanitised or fully trusted");
      }
      if (name === "className" || name === "class") {
        const cls = init?.getText(sf) ?? "";
        checkClasses(file, sf, node, cls);
      }
      if (name === "style" && ui && init) {
        const s = init.getText(sf);
        if (RAW_COLOUR_IN_STRING.test(s)) add(file, sf, node, "ui/raw-colour", "error", "raw colour in inline style; use a token (var(--a-*))", s);
        if (/fontFamily/.test(s)) add(file, sf, node, "ui/font-source", "warning", "fontFamily in inline style; use font-display/font-text/font-mono");
      }
    }

    // --- string literals (colours, emoji, class lists built outside className, placeholder copy)
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && ui) {
      const s = node.text;
      const parentIsImport = ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent);
      if (!parentIsImport) {
        if (RAW_COLOUR_IN_STRING.test(s) && !ts.isJsxAttribute(node.parent)) {
          // A list of colours is usually design data (scene background presets, brand palettes written into the
          // design state), not styling. Inline styles and classNames are checked separately as errors.
          const isData = ts.isArrayLiteralExpression(node.parent);
          add(
            file,
            sf,
            node,
            "ui/raw-colour",
            internal || isData ? "info" : "warning",
            isData ? "colour list in UI code: fine if it is design data, not styling" : "raw colour value in UI code; use a token unless it is design data",
            s,
          );
        }
        if (EMOJI.test(s)) add(file, sf, node, "ui/emoji", "error", "emoji in UI string", s);
        if (/\b(bg|text|border|ring|from|to|via|rounded|shadow|font)-/.test(s) && !ts.isJsxAttribute(node.parent)) {
          checkClasses(file, sf, node, s);
        }
      }
    }

    // --- calls
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sf).replace(/\s+/g, "");
      if (/^console\.(log|debug|info|trace)$/.test(callee) && !file.startsWith("scripts/")) {
        add(file, sf, node, "code/console-log", "warning", `${callee} left in product code`);
      }
      if (/^(window\.)?(alert|confirm|prompt)$/.test(callee) && ui && (callee.startsWith("window.") || !locallyDeclared.has(callee))) {
        add(file, sf, node, "ui/native-dialog", "error", `${callee}() blocks the page; use an in-product dialog`);
      }
      if (callee === "eval") add(file, sf, node, "sec/eval", "error", "eval()");
      if (/^sql\.raw$/.test(callee)) add(file, sf, node, "sec/sql-raw", "warning", "sql.raw(): confirm no user input reaches it");
      const sqlArg = node.arguments[0];
      // Only prepare()/exec() take SQL text (run/all/get on a statement take bound values; Map#get is not SQL).
      if (/\.(prepare|exec)$/.test(callee) && sqlArg && ts.isTemplateExpression(sqlArg)) {
        // Module constants (a table name) are safe. A plain identifier needs a look. Property access, calls and
        // other expressions are the likely injection paths.
        const spans = sqlArg.templateSpans.filter((s) => !(ts.isIdentifier(s.expression) && /^[A-Z][A-Z0-9_]*$/.test(s.expression.text)));
        if (spans.length > 0) {
          const onlyIdentifiers = spans.every((s) => ts.isIdentifier(s.expression));
          add(
            file,
            sf,
            node,
            "sec/sql-interpolation",
            onlyIdentifiers ? "info" : "warning",
            `${callee} with an interpolated template string: ${onlyIdentifiers ? "confirm the value is never user input" : "use bound parameters"}`,
            spans.map((s) => s.expression.getText(sf)).join(", "),
          );
        }
      }
    }
    if (ts.isNewExpression(node) && node.expression.getText(sf) === "Function") {
      add(file, sf, node, "sec/eval", "error", "new Function()");
    }

    // --- process.env in client code
    if (isClient && ts.isPropertyAccessExpression(node) && node.expression.getText(sf) === "process.env") {
      const key = node.name.text;
      if (!key.startsWith("NEXT_PUBLIC_") && key !== "NODE_ENV") {
        add(file, sf, node, "sec/client-env", "error", `"use client" file reads process.env.${key} (server-only value; undefined or leaked in the browser)`);
      }
    }

    // --- inline svg outside icon/3D code
    if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && ui) {
      const tag = ts.isJsxElement(node) ? node.openingElement.tagName.getText(sf) : node.tagName.getText(sf);
      if (tag === "svg" && !file.startsWith("src/icons/")) {
        add(file, sf, node, "ui/icon-source", "info", "inline <svg> outside src/icons: if it is an icon, take it from the icon system");
      }
    }

    // --- metadata objects with literal titles
    if (ts.isVariableDeclaration(node) && node.name.getText(sf) === "metadata" && node.initializer && ts.isObjectLiteralExpression(node.initializer) && ui) {
      for (const p of node.initializer.properties) {
        if (ts.isPropertyAssignment(p) && ["title", "description"].includes(p.name.getText(sf)) && ts.isStringLiteral(p.initializer)) {
          add(file, sf, p, "ui/hardcoded-text", textSeverity, `metadata.${p.name.getText(sf)} is a literal; use generateMetadata with getTranslations`, p.initializer.text);
        }
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);

  // comments and text: dev markers and placeholder copy
  const lines = text.split("\n");
  for (const m of text.matchAll(DEV_MARKERS)) {
    const line = lineOf(text, m.index ?? 0);
    add(file, null, line, "code/placeholder", "info", `"${m[0]}" marker`, lines[line - 1]?.trim());
  }
  // Placeholder copy only matters where users can see it: string literals and JSX text, not comments.
  const visitCopy = (node: ts.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const value = ts.isJsxText(node) ? node.getText(sf) : node.text;
      for (const m of value.matchAll(PLACEHOLDER_COPY)) {
        add(file, sf, node, "code/placeholder", "error", `placeholder copy "${m[0]}"`, value.trim().slice(0, 100));
      }
    }
    ts.forEachChild(node, visitCopy);
  };
  visitCopy(sf);
}

/** identity's radius tokens, read from src/styles/globals.css (design-system §5); `rounded-<token>` is the only allowed radius class. */
const RADIUS_TOKENS = new Set(
  [...readFileSync(path.join(ROOT, "src/styles/globals.css"), "utf8").matchAll(/--radius-([a-z]+)\s*:/g)].map((m) => m[1]),
);
/** Already reported as ui/default-palette (removed Tailwind radii). */
const REMOVED_RADIUS = new Set(["md", "lg", "xl", "2xl", "3xl", "4xl"]);
const RADIUS_CLASS = /(?:^|[\s"'`:])(rounded(?:-[trbl]{1,2}|-[se][se]?)?)-(\[[^\]\s]+\]|[a-z0-9]+)(?=$|[\s"'`])/g;

function checkClasses(file: string, sf: ts.SourceFile, node: ts.Node, cls: string): void {
  if (!isUi(file)) return;
  for (const m of cls.matchAll(DEFAULT_PALETTE_CLASS)) {
    add(file, sf, node, "ui/default-palette", "error", `"${m[1]}" uses the removed Tailwind palette: it generates no CSS; use token classes`);
  }
  for (const m of cls.matchAll(REMOVED_THEME_CLASS)) {
    add(file, sf, node, "ui/default-palette", "error", `"${m[1]}" is not in the ATELIER theme (removed on purpose): it generates no CSS`);
  }
  for (const m of cls.matchAll(RADIUS_CLASS)) {
    const [, utility, value] = m;
    if (value.startsWith("[")) {
      if (!/^\[var\(--radius-[a-z]+\)\]$/.test(value)) {
        add(file, sf, node, "ui/raw-radius", "error", `arbitrary radius "${utility}-${value}": use a radius token class (rounded-control, rounded-field, rounded-pill…)`);
      }
    } else if (value === "xs" || value === "sm") {
      add(file, sf, node, "ui/raw-radius", "warning", `"${utility}-${value}" is a legacy radius, banned on v2 surfaces (design-system §5): inline focus rings use rounded-control`);
    } else if (value === "full") {
      add(file, sf, node, "ui/raw-radius", "info", `"${utility}-full": fine for circles (avatars, dots); anything else should be rounded-pill`);
    } else if (!RADIUS_TOKENS.has(value) && !REMOVED_RADIUS.has(value)) {
      add(file, sf, node, "ui/raw-radius", "error", `"${utility}-${value}" is not a radius token (design-system §5): it generates no CSS`);
    }
  }
  // Tailwind 4.3: `outline-none` and `outline-hidden` both set --tw-outline-style:none, and `outline-2` reuses that
  // variable, so `outline-none … data-focus-visible:outline-2` never draws a focus ring. It needs `…:outline-solid`.
  if (/(^|[\s"'`])outline-(none|hidden)(?=$|[\s"'`])/.test(cls) && /:outline-(\d|\[)/.test(cls) && !/outline-(solid|dashed|dotted|double)\b/.test(cls)) {
    add(
      file,
      sf,
      node,
      "ui/focus-ring",
      "error",
      "focus ring never shows: `outline-none`/`outline-hidden` with a variant `:outline-<width>` and no `:outline-solid` (Tailwind 4.3 keeps --tw-outline-style:none). Add `data-focus-visible:outline-solid`",
    );
  }
  if (/\[#[0-9a-fA-F]{3,8}\]|\[(rgba?|hsla?|oklch)\(/.test(cls)) {
    add(file, sf, node, "ui/raw-colour", "error", "arbitrary colour value in className; use a token class");
  }
  if (GRADIENT.test(cls)) add(file, sf, node, "ui/gradient", "info", "gradient: confirm it has a purpose (brief §06 forbids random gradients)");
  if (GLASS.test(cls)) add(file, sf, node, "ui/glass", "warning", "backdrop blur: brief §06 forbids unnecessary glassmorphism");
  if (PURPLE.test(cls)) add(file, sf, node, "ui/purple", "warning", "purple/violet styling: brief forbids generic purple AI branding");
}

/* ------------------------------------------------------------------ */
/* CSS scan                                                            */
/* ------------------------------------------------------------------ */

function scanCss(file: string, text: string): void {
  const noComments = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  if (!isStyles(file)) {
    const cssLines = noComments.split("\n");
    for (const m of noComments.matchAll(RAW_COLOUR_IN_CSS)) {
      const line = lineOf(noComments, m.index ?? 0);
      // Black/white alpha inside a shadow is elevation, not palette: worth moving into tokens, not a palette breach.
      const here = cssLines[line - 1] ?? "";
      const inShadow = /shadow/i.test(here) || (/^\s*[0-9.-]/.test(here) && /shadow/i.test(cssLines[line - 2] ?? ""));
      const shadowAlpha = inShadow && /rgba?\(\s*(0 0 0|255 255 255|0,\s*0,\s*0)/.test(here.slice(here.indexOf(m[0])));
      add(
        file,
        null,
        line,
        "ui/raw-colour",
        shadowAlpha ? "warning" : "error",
        shadowAlpha ? "shadow colour defined outside src/styles: move the elevation into identity's shadow tokens" : `raw colour "${m[0]}" in CSS outside src/styles; use var(--a-*)`,
      );
    }
    for (const m of noComments.matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;}]+)/g)) {
      const value = m[1].trim();
      const parts = value.replace(/var\(--radius-[a-z]+(?:\s*,[^)]*)?\)/g, "").replace(/\b(0|inherit|initial|unset)\b/g, "").trim();
      if (!parts) continue;
      const circle = /^50%$/.test(parts);
      add(file, null, lineOf(noComments, m.index ?? 0), "ui/raw-radius", circle ? "info" : "error", circle ? "border-radius: 50% (circle): fine for avatars and dots" : `raw border-radius "${value}" outside src/styles: use var(--radius-*)`);
    }
    for (const m of noComments.matchAll(/font-family\s*:/g)) {
      add(file, null, lineOf(noComments, m.index ?? 0), "ui/font-source", "warning", "font-family outside src/styles");
    }
  }
  for (const m of noComments.matchAll(/(linear|radial|conic)-gradient\(/g)) {
    add(file, null, lineOf(noComments, m.index ?? 0), "ui/gradient", "info", "gradient: confirm it has a purpose");
  }
  for (const m of noComments.matchAll(/backdrop-filter/g)) {
    add(file, null, lineOf(noComments, m.index ?? 0), "ui/glass", "warning", "backdrop-filter: brief forbids unnecessary glassmorphism");
  }
}

/* ------------------------------------------------------------------ */
/* Route handlers: mutation hygiene (heuristic; confirm by reading)    */
/* ------------------------------------------------------------------ */

function scanRouteHandler(file: string, text: string): void {
  const mutating = [...text.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+(POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
  if (mutating.length === 0) return;
  const readsBody = /\b(readJson|request\.(json|text|formData|arrayBuffer|blob)|req\.(json|text|formData)|\.body\b)/.test(text);
  // Sign-up, sign-in, demo access and sign-out authenticate the caller; they authorise nothing.
  const isAuthRoute = /^src\/app\/api\/auth\//.test(file);
  const checks: [string, RegExp][] = [
    ["Origin check", /origin/i],
    // Validation is only required when the handler reads a body (ids in the path go through parseId).
    ["zod validation", readsBody ? /\.(safeParse|parse|parseAsync|safeParseAsync)\(|readJson\(|zod|Schema\b|schema\b/ : /.*/],
    ["authorisation", isAuthRoute ? /.*/ : /\b(can|authorize|authorise|assertCan|requireCapability|require[A-Z]\w*|withAuth|withMutation|guard)\w*\(/],
  ];
  const missing = checks.filter(([, re]) => !re.test(text)).map(([label]) => label);
  if (missing.length > 0) {
    findings.push(
      finding({
        check: "sec/mutation-guard",
        severity: "warning",
        file,
        line: lineOf(text, text.search(/export\s+(?:async\s+)?(?:function|const)\s+(POST|PUT|PATCH|DELETE)\b/)),
        message: `${mutating.join("/")} handler without a visible ${missing.join(", ")} (verify; may be inside a wrapper)`,
      }),
    );
  }
  if (/\b(path\.(join|resolve)|readFile|createReadStream|fs\.)/.test(text)) {
    findings.push(
      finding({ check: "sec/fs-in-route", severity: "info", file, message: "route handler touches the filesystem: review for path traversal" }),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Messages: emoji and placeholder copy                                */
/* ------------------------------------------------------------------ */

function scanMessages(file: string, text: string): void {
  const lines = text.split("\n");
  lines.forEach((l, i) => {
    if (EMOJI.test(l)) findings.push(finding({ check: "ui/emoji", severity: "error", file, line: i + 1, message: "emoji in a message", snippet: l.trim() }));
  });
}

/* ------------------------------------------------------------------ */

const tsFiles = listFiles(["src"], [".ts", ".tsx"]).filter((f) => !isTest(f));
const cssFiles = listFiles(["src"], [".css"]);
const msgFiles = listFiles(["messages"], [".json"]);

for (const f of tsFiles) {
  const text = readFileSync(path.join(ROOT, f), "utf8");
  scanTs(f, text);
  if (/^src\/app\/api\/.*\/route\.ts$/.test(f)) scanRouteHandler(f, text);
}
for (const f of cssFiles) scanCss(f, readFileSync(path.join(ROOT, f), "utf8"));
for (const f of msgFiles) scanMessages(f, readFileSync(path.join(ROOT, f), "utf8"));

console.log(`scan: ${tsFiles.length} ts/tsx, ${cssFiles.length} css, ${msgFiles.length} message files`);
printSummary("qa-scan", findings);
writeOutputs("Code scan (scripts/qa-scan.ts)", findings);
process.exitCode = findings.some((f) => f.severity === "error") ? 1 : 0;
