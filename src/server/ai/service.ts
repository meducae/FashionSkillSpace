/**
 * AI runs: creation (authorise → pre-flight → persist → enqueue), execution (context → views → Codex →
 * schema → references → persist, each a real step), cancellation, reads, interrupted-run recovery and
 * health. Services take the platform's injected Ctx, like every other service. OWNER: atelier-ai.
 */
import { and, desc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import type { AiRunKind, AiRunStatus, AiRunStep } from "@/contracts/ai";
import type { AiRunDTO, Locale, Viewer } from "@/contracts/domain";
import { newId } from "@/lib/ids";
import { loadSubject, requireProject, type Subject } from "@/server/authz";
import { iso, type Ctx } from "@/server/context";
import { writeTx } from "@/server/db";
import { briefs } from "@/server/db/schema";
import { loadUserSummaries } from "@/server/dto/people";
import { recordActivity } from "@/server/services/activity";
import { AppError } from "@/server/errors";
import type { AiContextSummary, AiHealth, AiRunDetail, AiRunRequest } from "@/features/ai/api-types";
import { aiConfig, taskSettings, type AiConfig } from "./config";
import { ensureCodexHome } from "./codex/home";
import { runCodex, type CodexRunnerOptions } from "./codex/runner";
import { pinnedObservations, proposalViews, runDTOs } from "./dto";
import { AiError, isAiError } from "./errors";
import { emitRunUpdate } from "./run-events";
import { getAiQueue } from "./queue";
import { aiProposals, aiRuns, type AiRunRow } from "./schema";
import { binaryPresent, clearUsageLimit, codexVersion, loginState, noteUsageLimit, usageLimitedUntil, forgetLoginState } from "./status";
import { StepLog } from "./steps";
import { parseStructuredOutput, strictSchemaFor } from "./structured";
import { briefCheckTask } from "./tasks/brief-check";
import { colourStoryTask } from "./tasks/colour-story";
import { garmentProposalTask } from "./tasks/garment-proposal";
import { changeNoteTask } from "./tasks/change-note";
import { creativeReviewTask } from "./tasks/creative-review";
import { projectPlanTask } from "./tasks/project-plan";
import { talentMatchTask } from "./tasks/talent-match";
import type { TaskDefinition, TaskEnv } from "./tasks/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous registry, narrowed by `kind`
const TASKS: Record<AiRunKind, TaskDefinition<any, any>> = {
  creative_review: creativeReviewTask,
  project_plan: projectPlanTask,
  talent_match: talentMatchTask,
  change_note: changeNoteTask,
  brief_check: briefCheckTask,
  colour_story: colourStoryTask,
  garment_proposal: garmentProposalTask,
};

const HEARTBEAT_MS = 10_000;
/** Per-person budget on the shared Codex login (runs per rolling hour). */
const RUNS_PER_HOUR = 30;
/** One person may hold at most this many queued + running runs (protects the shared single-slot queue). */
const ACTIVE_RUNS_PER_PERSON = 2;
/** Above this many waiting runs, new runs are refused until the queue drains. */
const MAX_WAITING = 8;
const STALE_MS = 45_000;
const TERMINAL: ReadonlySet<AiRunStatus> = new Set(["succeeded", "failed", "cancelled"]);

function queue(cfg: AiConfig = aiConfig()) {
  return getAiQueue(cfg.concurrency);
}

export function runnerOptions(cfg: AiConfig): CodexRunnerOptions {
  const fakeEnv: Record<string, string> = {};
  if (cfg.testDouble) {
    for (const [k, v] of Object.entries(process.env)) if (k.startsWith("FAKE_CODEX_") && v) fakeEnv[k] = v;
  }
  return {
    command: cfg.testDouble ? process.execPath : cfg.codexBin,
    prefixArgs: cfg.testDouble ? [cfg.codexBin] : [],
    model: cfg.model,
    codexHome: cfg.codexHome,
    runsDir: cfg.runsDir,
    env: fakeEnv,
  };
}

/* ------------------------------------------------------------------ */
/* Persistence helpers                                                 */
/* ------------------------------------------------------------------ */

function getRow(ctx: Ctx, runId: string): AiRunRow | undefined {
  return ctx.db.select().from(aiRuns).where(eq(aiRuns.id, runId)).get();
}

function update(ctx: Ctx, runId: string, values: Partial<AiRunRow>): void {
  ctx.db
    .update(aiRuns)
    .set({ ...values, updatedAt: iso(ctx) })
    .where(eq(aiRuns.id, runId))
    .run();
}

function publish(ctx: Ctx, row: AiRunRow, step: AiRunStep | null): void {
  emitRunUpdate({
    id: row.id,
    status: row.status,
    steps: row.steps,
    queuePosition: queue().position(row.id),
    error: row.errorCode ? { code: row.errorCode, message: row.errorMessage ?? row.errorCode } : null,
    retryAt: row.errorRetryAt,
  });
  if (row.projectId) {
    ctx.publish({ type: "ai.run.updated", projectId: row.projectId, runId: row.id, status: row.status, step });
  }
}

function refreshAndPublish(ctx: Ctx, runId: string, step: AiRunStep | null): void {
  const row = getRow(ctx, runId);
  if (row) publish(ctx, row, step);
}

/* ------------------------------------------------------------------ */
/* Liveness: heartbeat + recovery of runs lost to a restart            */
/* ------------------------------------------------------------------ */

const live = globalThis as typeof globalThis & { __atelierAiHeartbeat?: NodeJS.Timeout; __atelierAiCtx?: () => Ctx };

function ensureHeartbeat(ctxFactory: () => Ctx): void {
  live.__atelierAiCtx = ctxFactory;
  if (live.__atelierAiHeartbeat) return;
  live.__atelierAiHeartbeat = setInterval(() => {
    try {
      const ctx = live.__atelierAiCtx?.();
      if (!ctx) return;
      const ids = [...queuedOrRunningIds()];
      if (!ids.length) return;
      ctx.db.update(aiRuns).set({ heartbeatAt: iso(ctx) }).where(inArray(aiRuns.id, ids)).run();
    } catch (err) {
      console.error("[ai] heartbeat failed", err);
    }
  }, HEARTBEAT_MS);
  live.__atelierAiHeartbeat.unref();
}

function queuedOrRunningIds(): Set<string> {
  return queue().ids();
}

/** Mark queued/running runs whose owner stopped heart-beating as interrupted. Cheap; called on reads. */
export function recoverInterrupted(ctx: Ctx): number {
  const cutoff = new Date(ctx.now().getTime() - STALE_MS).toISOString();
  const stale = ctx.db
    .select()
    .from(aiRuns)
    .where(
      and(
        inArray(aiRuns.status, ["queued", "running"]),
        or(isNull(aiRuns.heartbeatAt), lt(aiRuns.heartbeatAt, cutoff)),
      ),
    )
    .all()
    .filter((r) => queue().position(r.id) === null);
  for (const row of stale) {
    const steps = row.steps.map((s) => (s.status === "active" ? { ...s, status: "failed" as const } : s));
    update(ctx, row.id, {
      status: "failed",
      steps,
      errorCode: "interrupted",
      errorMessage: "The server restarted while this run was in progress.",
      finishedAt: iso(ctx),
    });
    refreshAndPublish(ctx, row.id, null);
  }
  return stale.length;
}

/* ------------------------------------------------------------------ */
/* Authorisation of reads                                              */
/* ------------------------------------------------------------------ */

export function canReadRun(ctx: Ctx, subject: Subject | null, row: AiRunRow): boolean {
  if (!subject) return false;
  if (row.requestedById === subject.id) return true;
  switch (row.kind) {
    case "change_note":
    case "colour_story":
    case "garment_proposal":
      return false; // a private working draft (change note) or an unsaved look in the builder (colour story)
    case "creative_review":
    case "brief_check":
      try {
        requireProject(ctx.db, subject, row.projectId!, "project.view");
        return true;
      } catch {
        return false;
      }
    case "project_plan":
    case "talent_match": {
      if (!row.briefId) return false;
      const brief = ctx.db.select({ brandId: briefs.brandId }).from(briefs).where(eq(briefs.id, row.briefId)).get();
      return !!brief && subject.brandIds.includes(brief.brandId);
    }
  }
}

function readableRow(ctx: Ctx, viewer: Viewer | null, runId: string): AiRunRow {
  const row = getRow(ctx, runId);
  const subject = loadSubject(ctx.db, viewer);
  if (!row || !canReadRun(ctx, subject, row)) {
    if (!viewer) throw new AppError("unauthenticated", "sign in required");
    throw new AppError("not_found", "run not found");
  }
  return row;
}

/* ------------------------------------------------------------------ */
/* Create                                                              */
/* ------------------------------------------------------------------ */

/** Throws AiError when AI cannot run right now (no run row is created). */
async function preflight(cfg: AiConfig): Promise<void> {
  if (cfg.disabled) throw new AiError("ai_disabled", "AI is turned off on this server.");
  const limited = usageLimitedUntil();
  if (limited) throw new AiError("usage_limited", "The Codex usage limit has been reached.", { retryAt: limited });
  if (!(await binaryPresent(cfg))) throw new AiError("codex_missing", "The Codex CLI was not found.", { detail: cfg.codexBin });
  if (cfg.testDouble) return;
  const home = await ensureCodexHome({ home: cfg.codexHome, authSource: cfg.authSource, model: cfg.model });
  if (home.auth === "missing") throw new AiError("auth_required", "Codex is not signed in.");
  if ((await loginState(cfg)) === "signed_out") throw new AiError("auth_required", "Codex is not signed in.");
}

export async function startRun(
  ctx: Ctx,
  viewer: Viewer,
  request: AiRunRequest,
  ctxFactory: () => Ctx,
  opts: { locale?: Locale } = {},
): Promise<AiRunDetail> {
  const cfg = aiConfig();
  const task = TASKS[request.kind];
  const subject = loadSubject(ctx.db, viewer)!;
  // The language the person is READING (the UI's locale), not their stored profile preference.
  const locale = opts.locale ?? viewer.locale;
  const env: TaskEnv = { ctx, subject, locale };
  const scope = task.scope(env, request); // 403 / 404 before anything is created

  // Idempotent start: a second click while the same run is queued/running returns that run.
  const target =
    scope.versionId && request.kind === "creative_review"
      ? eq(aiRuns.versionId, scope.versionId)
      : request.kind === "brief_check" && scope.projectId
        ? eq(aiRuns.projectId, scope.projectId)
        : request.kind === "colour_story" || request.kind === "garment_proposal"
          ? eq(aiRuns.kind, request.kind) // one at a time per person: a second click returns the running one
        : scope.briefId
          ? eq(aiRuns.briefId, scope.briefId)
          : scope.designId
            ? eq(aiRuns.designId, scope.designId)
            : null;
  if (target) {
    const active = ctx.db
      .select({ id: aiRuns.id })
      .from(aiRuns)
      .where(and(eq(aiRuns.requestedById, viewer.id), eq(aiRuns.kind, request.kind), inArray(aiRuns.status, ["queued", "running"]), target))
      .get();
    if (active && queue(cfg).position(active.id) !== null) return getRunDetail(ctx, viewer, active.id);
  }

  // Fair use of the single shared Codex slot.
  const mine = queue(cfg).ids();
  const myActive = mine.size
    ? ctx.db
        .select({ id: aiRuns.id })
        .from(aiRuns)
        .where(and(eq(aiRuns.requestedById, viewer.id), inArray(aiRuns.id, [...mine])))
        .all().length
    : 0;
  if (myActive >= ACTIVE_RUNS_PER_PERSON) throw new AiError("too_many_runs", "Too many AI runs in progress for this person.");
  if (queue(cfg).stats().waiting >= MAX_WAITING) throw new AiError("queue_full", "The AI queue is full right now.");
  const hourAgo = new Date(ctx.now().getTime() - 3_600_000).toISOString();
  const recent = ctx.db
    .select({ id: aiRuns.id })
    .from(aiRuns)
    .where(and(eq(aiRuns.requestedById, viewer.id), gt(aiRuns.createdAt, hourAgo)))
    .all().length;
  if (recent >= RUNS_PER_HOUR) throw new AiError("too_many_runs", "Too many AI runs in the last hour.");

  await preflight(cfg);

  const settings = taskSettings(request.kind);
  const now = iso(ctx);
  const { kind, ...input } = request;
  const id = newId("air");
  ctx.db
    .insert(aiRuns)
    .values({
      id,
      kind,
      status: "queued",
      model: cfg.model,
      reasoningEffort: settings.effort,
      requestedById: viewer.id,
      ...scope,
      parentRunId: request.kind === "project_plan" ? (request.previousRunId ?? null) : null,
      locale,
      input:
        kind === "change_note"
          ? { designId: request.designId, baseVersionId: request.baseVersionId, intent: request.intent ?? null, addressesNoteIds: request.addressesNoteIds ?? [] }
          : input,
      createdAt: now,
      updatedAt: now,
      heartbeatAt: now,
    })
    .run();

  ensureHeartbeat(ctxFactory);
  queue(cfg).enqueue({
    id,
    run: (signal) => executeRun(ctxFactory(), id, request, signal),
    onCancelledWhileQueued: () => {
      const c = ctxFactory();
      update(c, id, { status: "cancelled", errorCode: "cancelled", errorMessage: "Cancelled before it started.", finishedAt: iso(c) });
      refreshAndPublish(c, id, null);
    },
  });
  refreshAndPublish(ctx, id, null);
  return getRunDetail(ctx, viewer, id);
}

/* ------------------------------------------------------------------ */
/* Execute                                                             */
/* ------------------------------------------------------------------ */

function toAiError(err: unknown): AiError {
  if (isAiError(err)) return err;
  if (err instanceof AppError) {
    if (err.code === "forbidden" || err.code === "unauthenticated") return new AiError("forbidden", err.message);
    if (err.code === "invalid_input") return new AiError("invalid_input", err.message);
    return new AiError("context_unavailable", err.message);
  }
  console.error("[ai] unexpected error", err);
  return new AiError("internal", "Unexpected error while running the AI task.");
}

export async function executeRun(ctx: Ctx, runId: string, request: AiRunRequest, signal: AbortSignal): Promise<void> {
  const cfg = aiConfig();
  const row = getRow(ctx, runId);
  if (!row || row.status !== "queued") return;
  const task = TASKS[request.kind];
  const settings = taskSettings(request.kind);
  const subject = loadSubject(ctx.db, { id: row.requestedById })!;
  const env: TaskEnv = { ctx, subject, locale: row.locale };

  const steps = new StepLog(row.steps, () => iso(ctx), (list, changed) => {
    update(ctx, runId, { steps: list });
    refreshAndPublish(ctx, runId, changed);
  });
  update(ctx, runId, { status: "running", startedAt: iso(ctx), heartbeatAt: iso(ctx) });

  const cancelled = () => {
    if (signal.aborted) throw new AiError("cancelled", "The run was cancelled.");
  };

  try {
    steps.start("context");
    const built = await task.build(env, request);
    update(ctx, runId, { context: built.context, contextImages: built.views });
    steps.done("context", built.stats);
    cancelled();

    let images: Awaited<ReturnType<NonNullable<typeof task.images>>> = [];
    if (task.images) {
      steps.start("views");
      images = built.views.length ? await task.images(env, built.views) : [];
      steps.done("views", { count: images.length });
      cancelled();
    }

    await preflight(cfg);
    const { strict } = strictSchemaFor(task.outputSchema);
    const prompt = task.prompt(built, request, env.locale);

    steps.start("dispatch", { effort: settings.effort });
    let reasoningStarted = 0;
    const result = await runCodex(
      runnerOptions(cfg),
      {
        prompt,
        schema: strict,
        images,
        effort: settings.effort,
        timeoutMs: settings.timeoutMs,
        signal,
        onSignal: (s) => {
          switch (s.kind) {
            case "thread_started":
              steps.done("dispatch");
              break;
            case "turn_started":
              reasoningStarted = Date.now();
              steps.start("reasoning");
              break;
            case "reconnecting":
              steps.note(steps.active() ?? "dispatch", { reconnect: s.attempt, of: s.of });
              break;
            case "message":
              steps.done("reasoning", { seconds: Math.round((Date.now() - (reasoningStarted || Date.now())) / 100) / 10 });
              break;
            default:
              break;
          }
        },
      },
      {
        onRetry: () => steps.start("dispatch", { effort: settings.effort, attempt: 2 }),
      },
    );
    steps.done("output", {
      ...(result.usage ? { inputTokens: result.usage.inputTokens, outputTokens: result.usage.outputTokens } : {}),
      seconds: Math.round(result.durationMs / 100) / 10,
    });
    if (result.warnings.length) console.warn(`[ai] run ${runId} warnings:`, result.warnings.slice(0, 5));
    cancelled();

    steps.start("schema");
    const parsed = parseStructuredOutput(result.text, task.outputSchema, task.salvage);
    steps.done("schema", { adjusted: parsed.dropped.length });

    steps.start("references");
    const validated = task.validate(parsed.output, built, env, request);
    steps.done("references", { dropped: validated.dropped.length });
    cancelled(); // a cancel that arrives after the model answered still wins over persisting

    steps.start("persist");
    const at = iso(ctx);
    const current = getRow(ctx, runId)!;
    writeTx(ctx.db, (tx) => {
      const txEnv: TaskEnv = { ...env, ctx: { ...ctx, db: tx } };
      task.persist?.(txEnv, runId, built, validated, at);
      // Project feed: a review is a shared event; change notes narrate a private draft and stay out of it.
      if (current.projectId && request.kind === "creative_review") {
        const piece = (built.context.piece as { title?: string } | undefined)?.title ?? "";
        const number = (built.context.version as { number?: number } | undefined)?.number;
        recordActivity(tx, ctx, {
          projectId: current.projectId,
          actorId: current.requestedById,
          verb: "ai.run.completed",
          objectId: runId,
          summary: number ? `${piece} · V${number}` : piece,
          data: { kind: request.kind, designId: current.designId, versionId: current.versionId },
        });
      }
      tx.update(aiRuns)
        .set({
          output: validated.output,
          dropped: [...parsed.dropped, ...validated.dropped],
          usage: result.usage,
          attempts: result.attempts,
          modelMs: result.durationMs,
          updatedAt: at,
        })
        .where(eq(aiRuns.id, runId))
        .run();
    });
    steps.done("persist");
    update(ctx, runId, { status: "succeeded", finishedAt: iso(ctx) });
    clearUsageLimit();
    refreshAndPublish(ctx, runId, null);
  } catch (err) {
    const e = signal.aborted && !isAiError(err) ? new AiError("cancelled", "The run was cancelled.") : toAiError(err);
    steps.failActive();
    if (e.code === "usage_limited") noteUsageLimit(e.retryAt);
    if (e.code === "auth_required") forgetLoginState();
    update(ctx, runId, {
      status: e.code === "cancelled" ? "cancelled" : "failed",
      errorCode: e.code,
      errorMessage: e.message,
      errorRetryAt: e.retryAt,
      finishedAt: iso(ctx),
    });
    if (e.detail) console.warn(`[ai] run ${runId} ${e.code}: ${e.detail}`);
    refreshAndPublish(ctx, runId, null);
  }
}

/* ------------------------------------------------------------------ */
/* Read / cancel / list                                                */
/* ------------------------------------------------------------------ */

export function getRunDetail(ctx: Ctx, viewer: Viewer | null, runId: string): AiRunDetail {
  // Authorise first: anonymous or unauthorised requests never trigger the recovery write.
  readableRow(ctx, viewer, runId);
  recoverInterrupted(ctx);
  const row = readableRow(ctx, viewer, runId);
  const task = TASKS[row.kind];
  const [run] = runDTOs(ctx.db, [row]);
  const proposals =
    row.kind === "creative_review"
      ? proposalViews(ctx.db, ctx.db.select().from(aiProposals).where(eq(aiProposals.runId, row.id)).all())
      : [];
  let context = null;
  if (row.context) {
    try {
      context = task.summarize(row.context, row.contextImages);
    } catch {
      context = null;
    }
  }
  const candidateIds = row.kind === "talent_match" && Array.isArray(row.input.candidateIds) ? (row.input.candidateIds as string[]) : [];
  const people = candidateIds.length ? [...loadUserSummaries(ctx.db, candidateIds).values()] : [];
  return {
    run,
    queuePosition: queue().position(row.id),
    context,
    proposals,
    pinned: row.kind === "creative_review" ? pinnedObservations(ctx.db, row.id) : [],
    retryAt: row.errorRetryAt,
    people: candidateIds.map((id) => people.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p),
  };
}

export function cancelRun(ctx: Ctx, viewer: Viewer, runId: string): AiRunDetail {
  const row = readableRow(ctx, viewer, runId);
  if (TERMINAL.has(row.status)) return getRunDetail(ctx, viewer, runId);
  // The requester can always cancel; others who can read the run may cancel only project runs they could start.
  if (row.requestedById !== viewer.id) {
    const subject = loadSubject(ctx.db, viewer);
    if (!row.projectId) throw new AppError("forbidden", "only the requester can cancel this run");
    requireProject(ctx.db, subject, row.projectId, "ai.use");
  }
  const outcome = queue().cancel(row.id);
  if (outcome === null) {
    update(ctx, row.id, { status: "cancelled", errorCode: "cancelled", errorMessage: "Cancelled.", finishedAt: iso(ctx) });
    refreshAndPublish(ctx, row.id, null);
  }
  return getRunDetail(ctx, viewer, runId);
}

export interface RunFilter {
  kind?: AiRunKind;
  projectId?: string;
  designId?: string;
  versionId?: string;
  briefId?: string;
  limit?: number;
}

/** Recent runs the viewer may read, newest first (panels show the latest review without re-running). */
export function listRuns(ctx: Ctx, viewer: Viewer, filter: RunFilter): AiRunDTO[] {
  if (!filter.projectId && !filter.designId && !filter.versionId && !filter.briefId) {
    throw new AppError("invalid_input", "filter by projectId, designId, versionId or briefId");
  }
  recoverInterrupted(ctx);
  const conditions = [];
  if (filter.kind) conditions.push(eq(aiRuns.kind, filter.kind));
  if (filter.projectId) conditions.push(eq(aiRuns.projectId, filter.projectId));
  if (filter.designId) conditions.push(eq(aiRuns.designId, filter.designId));
  if (filter.versionId) conditions.push(eq(aiRuns.versionId, filter.versionId));
  if (filter.briefId) conditions.push(eq(aiRuns.briefId, filter.briefId));
  const limit = Math.min(Math.max(filter.limit ?? 10, 1), 30);
  const subject = loadSubject(ctx.db, viewer);
  const readable: AiRunRow[] = [];
  // Authorise before limiting: page through the (narrow) result until enough readable runs are found.
  for (let offset = 0; readable.length < limit; offset += 100) {
    const page = ctx.db.select().from(aiRuns).where(and(...conditions)).orderBy(desc(aiRuns.createdAt)).limit(100).offset(offset).all();
    for (const row of page) if (readable.length < limit && canReadRun(ctx, subject, row)) readable.push(row);
    if (page.length < 100) break;
  }
  return runDTOs(ctx.db, readable);
}

/* ------------------------------------------------------------------ */
/* Health                                                              */
/* ------------------------------------------------------------------ */

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export async function aiHealth(ctx: Ctx, opts: { refreshLogin?: boolean } = {}): Promise<AiHealth> {
  const cfg = aiConfig();
  const present = await binaryPresent(cfg);
  let version: string | null = null;
  let login: AiHealth["auth"]["state"] = "unknown";
  let link: AiHealth["auth"]["link"] = "unknown";
  if (present && !cfg.testDouble) {
    const home = await ensureCodexHome({ home: cfg.codexHome, authSource: cfg.authSource, model: cfg.model }).catch(() => null);
    link = home?.auth ?? "unknown";
    [version, login] = await Promise.all([codexVersion(cfg), loginState(cfg, opts.refreshLogin)]);
  } else if (cfg.testDouble) {
    version = "test-double";
    login = "signed_in";
    link = "linked";
  }
  let retryAt = usageLimitedUntil();
  if (!retryAt) {
    // A previous process may have learned the limit: trust the newest usage-limited run if still in force.
    const last = ctx.db
      .select({ retryAt: aiRuns.errorRetryAt })
      .from(aiRuns)
      .where(eq(aiRuns.errorCode, "usage_limited"))
      .orderBy(desc(aiRuns.createdAt))
      .limit(1)
      .get();
    if (last?.retryAt && Date.parse(last.retryAt) > Date.now()) {
      noteUsageLimit(last.retryAt);
      retryAt = last.retryAt;
    }
  }

  const reason = cfg.disabled
    ? "ai_disabled"
    : !present
      ? "codex_missing"
      : login === "signed_out" || link === "missing"
        ? "auth_required"
        : retryAt
          ? "usage_limited"
          : null;

  const recent = ctx.db
    .select({ kind: aiRuns.kind, effort: aiRuns.reasoningEffort, ms: aiRuns.modelMs, model: aiRuns.model })
    .from(aiRuns)
    .where(eq(aiRuns.status, "succeeded"))
    .orderBy(desc(aiRuns.finishedAt))
    .limit(200)
    .all()
    .filter((r) => r.ms !== null && r.model === cfg.model);
  const groups = new Map<string, { kind: AiRunKind; effort: string; values: number[] }>();
  for (const r of recent) {
    const key = `${r.kind}:${r.effort}`;
    const g = groups.get(key) ?? { kind: r.kind, effort: r.effort, values: [] };
    if (g.values.length < 20) g.values.push(r.ms!);
    groups.set(key, g);
  }

  return {
    status: reason ? "unavailable" : "available",
    reason,
    retryAt: reason === "usage_limited" ? retryAt : null,
    binary: { present, version },
    auth: { state: login, link },
    model: cfg.model,
    queue: queue(cfg).stats(),
    latency: [...groups.values()].map((g) => ({ kind: g.kind, effort: g.effort, medianMs: median(g.values), runs: g.values.length })),
    checkedAt: iso(ctx),
  };
}

/* ------------------------------------------------------------------ */
/* Context preview (what the AI will see — before spending a run)      */
/* ------------------------------------------------------------------ */

export async function previewContext(ctx: Ctx, viewer: Viewer, request: AiRunRequest, opts: { locale?: Locale } = {}): Promise<AiContextSummary> {
  const task = TASKS[request.kind];
  const subject = loadSubject(ctx.db, viewer)!;
  const env: TaskEnv = { ctx, subject, locale: opts.locale ?? viewer.locale };
  task.scope(env, request);
  const built = await task.build(env, request);
  return task.summarize(built.context, built.views);
}
