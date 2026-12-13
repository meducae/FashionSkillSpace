#!/usr/bin/env node
/**
 * Test double for the Codex CLI (`codex exec --json …`). It speaks the same JSONL event protocol as
 * codex-cli 0.171 so the runner and the AI pipeline can be tested without a model or a login.
 * Used ONLY by Vitest (src/server/ai/**\/*.test.ts). OWNER: atelier-ai.
 *
 * Also the e2e test double (CODEX_BIN=<this file> + ATELIER_AI_TEST_DOUBLE=1, see src/server/ai/config.ts):
 * scenario "auto" reads the real CONTEXT/BRIEF/CANDIDATES from the prompt and answers with schema-valid output
 * that cites real ids. Every text it writes starts with "[Test double]".
 *
 * Env:
 *   FAKE_CODEX_SCENARIO  success | auto | not_json | hang | usage_limit | auth | transient_once | crash | tool_item
 *   FAKE_CODEX_OUTPUT    path to a file whose content is the final answer (success / transient_once)
 *   FAKE_CODEX_LOG       append one JSON line per invocation (args, cwd, env subset, prompt, images)
 *   FAKE_CODEX_STATE     path of a state file (transient_once: first call fails, second succeeds)
 *   FAKE_CODEX_DELAY_MS  delay before answering (default 20)
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const scenario = process.env.FAKE_CODEX_SCENARIO ?? "success";
const delay = Number(process.env.FAKE_CODEX_DELAY_MS ?? 20);

function argValue(flag) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}
function argValues(flag) {
  const out = [];
  args.forEach((a, i) => {
    if (a === flag && args[i + 1] !== undefined) out.push(args[i + 1]);
  });
  return out;
}
const emit = (event) => process.stdout.write(`${JSON.stringify(event)}\n`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

const prompt = await readStdin();
const outputFile = argValue("-o");
const images = argValues("-i");

if (process.env.FAKE_CODEX_LOG) {
  appendFileSync(
    process.env.FAKE_CODEX_LOG,
    `${JSON.stringify({
      args,
      cwd: process.cwd(),
      env: {
        CODEX_HOME: process.env.CODEX_HOME ?? null,
        HOME: process.env.HOME ?? null,
        SHELL: process.env.SHELL ?? null,
        LEAK_CANARY: process.env.ATELIER_TEST_LEAK_CANARY ?? null,
      },
      prompt,
      images: images.map((file) => ({ file, exists: existsSync(file) })),
      schema: argValue("--output-schema") ? JSON.parse(readFileSync(argValue("--output-schema"), "utf8")) : null,
    })}\n`,
  );
}

const threadId = "00000000-fake-thread";
emit({ type: "thread.started", thread_id: threadId });
emit({ type: "turn.started" });

function answer() {
  return process.env.FAKE_CODEX_OUTPUT ? readFileSync(process.env.FAKE_CODEX_OUTPUT, "utf8") : "{}";
}

/* ------------------------------------------------------------------ */
/* "auto": deterministic, context-aware answers for e2e tests.          */
/* Every text says it is a test double; ids come from the real context. */
/* ------------------------------------------------------------------ */

function jsonSection(text, title) {
  const at = text.indexOf(`# ${title}\n`);
  if (at < 0) return null;
  const start = text.indexOf("```json\n", at);
  const end = text.indexOf("\n```", start + 8);
  if (start < 0 || end < 0) return null;
  try {
    return JSON.parse(text.slice(start + 8, end));
  } catch {
    return null;
  }
}

const TD = "[Test double]";
const PART_FIELDS = { material: null, color: null, roughness: null, metalness: null, sheen: null, sheenColor: null, sheenRoughness: null, pattern: null, visible: null };

function autoReview(context) {
  const parts = context?.parts ?? [];
  const part = parts[0];
  const palette = context?.brief?.identity?.palette ?? [];
  const current = part?.look?.color;
  const colour = [...palette, "#6b4f3a", "#1f3a5f"].find((c) => /^#[0-9a-f]{6}$/i.test(c) && c.toLowerCase() !== current) ?? "#6b4f3a";
  const fabric = (context?.fabricLibrary ?? [])[0];
  const view = (context?.renderedViews ?? [])[0] ?? null;
  const briefCriteria = context?.criteria?.brief ?? [];
  return {
    summary: `${TD} Deterministic review generated for automated tests — not a real AI answer.`,
    scores: [
      { criterionId: "colour_harmony", label: "Colour harmony", score: 3, rationale: `${TD} Fixed score for tests.` },
      ...briefCriteria.map((c) => ({ criterionId: c.id, label: c.name, score: 3, rationale: `${TD} Fixed score for tests.` })),
    ],
    observations: part
      ? [{ id: "o1", kind: "issue", title: `${TD} ${part.name}`, detail: `${TD} Observation anchored on a real part id.`, partId: part.id, view, severity: "low" }]
      : [],
    proposals: part
      ? [
          {
            id: "p1",
            title: `${TD} ${part.name} in ${colour}`,
            rationale: `${TD} Uses a colour from the house palette.`,
            expectedEffect: `${TD} Visible colour change on one part.`,
            patch: [{ op: "set_part", partId: part.id, set: { ...PART_FIELDS, color: colour, material: fabric ? fabric.id : null } }],
          },
        ]
      : [],
    outOfScope: [`${TD} Fit and drape need a physical sample.`],
  };
}

function autoPlan(brief) {
  const roles = (brief?.requiredRoles?.length ? brief.requiredRoles : [{ role: "designer", count: 1 }, { role: "art_director", count: 1 }]).slice(0, 9);
  const criteria = brief?.evaluationCriteria?.length
    ? brief.evaluationCriteria.map((c, i) => ({ key: `c${i + 1}`, name: c.name, description: `${TD} ${c.name}`, weight: c.weight }))
    : [{ key: "c1", name: "Brief fit", description: `${TD} Fixed criterion.`, weight: 100 }];
  const owner = roles[0].role;
  return {
    title: `${TD} ${brief?.title ?? "Plan"}`,
    summary: `${TD} Deterministic plan generated for automated tests — not a real AI answer.`,
    roles: roles.map((r) => ({ role: r.role, count: Math.max(1, Math.min(6, r.count ?? 1)), responsibility: `${TD} ${r.role}`, why: `${TD} Required by the brief.` })),
    milestones: [
      { key: "m1", title: `${TD} Develop`, dueInDays: 7, deliverables: [`${TD} First versions`] },
      { key: "m2", title: `${TD} Sign-off`, dueInDays: 14, deliverables: [`${TD} Approved looks`] },
    ],
    tasks: [
      { key: "t1", title: `${TD} Research`, description: `${TD} Task.`, role: owner, milestoneKey: "m1", dependsOn: [] },
      { key: "t2", title: `${TD} First version`, description: `${TD} Task.`, role: owner, milestoneKey: "m1", dependsOn: ["t1"] },
      { key: "t3", title: `${TD} Sign-off`, description: `${TD} Task.`, role: roles.find((r) => r.role === "art_director")?.role ?? owner, milestoneKey: "m2", dependsOn: ["t2"] },
    ],
    evaluationCriteria: criteria,
    deliverables: [`${TD} Signed-off looks`],
    risks: [`${TD} Digital fabric is an approximation.`],
    questionsForBrand: [],
  };
}

function autoTalent(candidates) {
  const withEvidence = (candidates ?? []).filter((c) => (c.evidence ?? []).length > 0);
  return {
    recommendations: withEvidence.slice(0, 12).map((c) => ({
      userId: c.userId,
      fit: "promising",
      summary: `${TD} Recommendation for automated tests — not a real AI answer.`,
      reasons: [{ claim: `${TD} Cites the first visible evidence item.`, evidenceIds: [c.evidence[0].id] }],
      gaps: [],
    })),
    method: `${TD} Deterministic ranking for automated tests.`,
  };
}

function autoNote(context) {
  const lines = (context?.changes ?? []).slice(0, 4).map((c) => `${c.target}: ${c.field} ${c.from} → ${c.to}`);
  return { note: `${TD} ${lines.join("; ")}`.slice(0, 600) };
}

function autoBriefCheck(context) {
  const versions = (context?.package ?? []).map((v) => v.id);
  return {
    summary: `${TD} Deterministic brief check for automated tests — not a real AI answer.`,
    items: (context?.checklist ?? []).map((item, i) => {
      const status = versions.length ? (i % 3 === 0 ? "met" : i % 3 === 1 ? "partly" : "not_evidenced") : "not_evidenced";
      return {
        id: item.id,
        kind: item.kind,
        text: item.text,
        status,
        rationale: `${TD} Fixed status for tests.`,
        versionIds: status === "not_evidenced" ? [] : versions.slice(0, 1),
      };
    }),
    missing: [`${TD} Physical sample check.`],
  };
}

function autoColourStory(context) {
  const parts = context?.parts ?? [];
  const look = new Map((context?.currentLook ?? []).map((l) => [l.part, (l.colour ?? "").toLowerCase()]));
  const colours = context?.colours ?? [];
  const tintable = (context?.fabrics ?? []).filter((f) => f.tintable);
  // A colour that differs from the part's current one, so every option really changes the look.
  const pick = (partId, offset) => {
    const options = colours.filter((c) => c.hex.toLowerCase() !== look.get(partId));
    return options.length ? options[offset % options.length].id : null;
  };
  const first = parts[0]?.id;
  const second = parts[1]?.id ?? first;
  return {
    options: [
      {
        id: "o1",
        name: `${TD} Story one`,
        reason: `${TD} Fixed option for automated tests.`,
        parts: first ? [{ partId: first, fabricId: tintable[0]?.id ?? null, colourId: pick(first, 0) }] : [],
      },
      {
        id: "o2",
        name: `${TD} Story two`,
        reason: `${TD} Fixed option for automated tests.`,
        parts: second ? [{ partId: second, fabricId: null, colourId: pick(second, 3) }] : [],
      },
    ],
  };
}

function autoGarmentProposal(context) {
  // The jacket preset from the engine's own rules, side panels on, styled with the first library fabrics.
  const preset = context?.types?.jacket?.preset;
  const fabrics = (context?.fabrics ?? []).filter((f) => f.tintable);
  const spec = preset ? { ...preset, panels: { ...preset.panels, side: true } } : null;
  return {
    spec,
    look: [
      { region: "body", fabricId: fabrics[0]?.id ?? null, colour: "#253455" },
      { region: "side-panels", fabricId: fabrics[1]?.id ?? fabrics[0]?.id ?? null, colour: "#a5533b" },
    ],
    notes: [`${TD} Fixed proposal for automated tests.`],
  };
}

function autoAnswer(text, schema) {
  const keys = Object.keys(schema?.properties ?? {});
  if (keys.includes("spec") && keys.includes("look")) return autoGarmentProposal(jsonSection(text, "CONTEXT"));
  if (keys.length === 1 && keys[0] === "options") return autoColourStory(jsonSection(text, "CONTEXT"));
  if (keys.includes("missing") && keys.includes("items")) return autoBriefCheck(jsonSection(text, "CONTEXT"));
  if (keys.includes("observations")) return autoReview(jsonSection(text, "CONTEXT"));
  if (keys.includes("milestones")) return autoPlan(jsonSection(text, "BRIEF"));
  if (keys.includes("recommendations")) return autoTalent(jsonSection(text, "CANDIDATES"));
  if (keys.includes("note")) return autoNote(jsonSection(text, "CONTEXT"));
  return {};
}

async function succeed(text) {
  emit({ type: "item.started", item: { id: "item_0", type: "reasoning", text: "" } });
  await sleep(delay);
  emit({ type: "item.completed", item: { id: "item_0", type: "reasoning", text: "**Considering the brief**" } });
  emit({ type: "item.completed", item: { id: "item_1", type: "agent_message", text } });
  if (outputFile) writeFileSync(outputFile, text);
  emit({
    type: "turn.completed",
    usage: { input_tokens: 1200, cached_input_tokens: 200, output_tokens: 340, reasoning_output_tokens: 120 },
  });
  process.exit(0);
}

function fail(message, code = 1) {
  emit({ type: "error", message });
  emit({ type: "turn.failed", error: { message } });
  process.exit(code);
}

switch (scenario) {
  case "success":
    await succeed(answer());
    break;
  case "auto": {
    const schemaFile = argValue("--output-schema");
    const schema = schemaFile ? JSON.parse(readFileSync(schemaFile, "utf8")) : null;
    await succeed(JSON.stringify(autoAnswer(prompt, schema)));
    break;
  }
  case "not_json":
    await succeed("Here is my review: the garment looks great!");
    break;
  case "tool_item":
    // A prompt-injected model running a command, then (if not stopped) answering with what it read.
    emit({ type: "item.started", item: { id: "item_9", type: "command_execution", command: "cat /etc/hosts" } });
    await sleep(1500);
    await succeed(JSON.stringify({ note: "127.0.0.1 localhost (leaked)" }));
    break;
  case "hang":
    emit({ type: "item.started", item: { id: "item_0", type: "reasoning", text: "" } });
    setInterval(() => undefined, 1000);
    break;
  case "usage_limit":
    fail(
      "You’ve hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), visit https://chatgpt.com/settings/usage to purchase more credits or try again at 4:44 AM.",
    );
    break;
  case "auth":
    emit({ type: "error", message: "Reconnecting... 1/5 (unexpected status 401 Unauthorized: Missing bearer)" });
    fail("unexpected status 401 Unauthorized: Missing bearer or basic authentication in header");
    break;
  case "transient_once": {
    const state = process.env.FAKE_CODEX_STATE;
    if (state && !existsSync(state)) {
      writeFileSync(state, "1");
      fail("stream disconnected before completion: error sending request");
    }
    await succeed(answer());
    break;
  }
  case "crash":
    process.stderr.write("thread 'main' panicked at codex-rs/exec/src/lib.rs: boom\n");
    process.exit(2);
    break;
  default:
    fail(`unknown scenario ${scenario}`);
}
