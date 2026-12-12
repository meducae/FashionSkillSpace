#!/usr/bin/env node
/**
 * Test double for the Codex CLI (`codex exec --json …`). It speaks the same JSONL event protocol as
 * codex-cli 0.171 so the runner and the AI pipeline can be tested without a model or a login.
 * Used ONLY by Vitest (src/server/ai/**\/*.test.ts). OWNER: atelier-ai.
 *
 * Env:
 *   FAKE_CODEX_SCENARIO  success | not_json | hang | usage_limit | auth | transient_once | crash | tool_item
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
  case "not_json":
    await succeed("Here is my review: the garment looks great!");
    break;
  case "tool_item":
    emit({ type: "item.started", item: { id: "item_9", type: "command_execution", command: "ls" } });
    await succeed(answer());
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
