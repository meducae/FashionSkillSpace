/**
 * AI tables (SQLite via Drizzle). OWNER: atelier-ai. Included by drizzle.config.ts next to the platform schema;
 * migrations are generated into drizzle/ by atelier-platform.
 *
 * - `ai_runs`: one row per AI job (real Codex run), with the exact context the model saw, its real steps,
 *   validated output and what validation dropped. Rows are updated while the run progresses.
 * - `ai_proposals`: Creative Director proposals (design-state patches). A human accepts (→ a new version with
 *   origin "ai_proposal", authored by that human) or rejects; the decision is recorded here.
 * - `ai_observation_notes`: which observation a human pinned as a note (no duplicates, shown in the panel).
 *
 * Keep imports relative and type-only (drizzle-kit loads this file without the `@/` alias).
 */
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { AiRunKind, AiRunStatus, AiRunStep } from "../../contracts/ai";
import type { DesignStatePatch, StandardView } from "../../contracts/design-state";
import type { Locale } from "../../contracts/domain";
import { briefs, designs, notes, projects, users, versions } from "../db/schema";

const jsonArray = <T>(name: string) =>
  text(name, { mode: "json" })
    .$type<T[]>()
    .notNull()
    .default(sql`'[]'`);

export interface AiRunUsage {
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
}

/** A rendered view that was attached to the model call (blob = version preview or a captured view). */
export interface AiContextImage {
  /** A standard 3D view, or "reference": a designer's own sketch/photo (garment proposal). */
  view: StandardView | "reference";
  blobHash: string;
  width: number;
  height: number;
  source: "version_preview" | "captured" | "reference";
}

/** Rendered views only (a reference image is the designer's, not a render of a version). */
export function isRenderedView(v: AiContextImage): v is AiContextImage & { view: StandardView } {
  return v.view !== "reference";
}

export const aiRuns = sqliteTable(
  "ai_runs",
  {
    id: text("id").primaryKey(),
    kind: text("kind").$type<AiRunKind>().notNull(),
    status: text("status").$type<AiRunStatus>().notNull(),
    provider: text("provider").$type<"codex-cli">().notNull().default("codex-cli"),
    model: text("model").notNull(),
    reasoningEffort: text("reasoning_effort").notNull(),
    requestedById: text("requested_by_id")
      .notNull()
      .references(() => users.id),
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    designId: text("design_id").references(() => designs.id, { onDelete: "cascade" }),
    versionId: text("version_id").references(() => versions.id),
    briefId: text("brief_id").references(() => briefs.id, { onDelete: "cascade" }),
    /** The run that this one regenerates (plan "regenerate with instructions"). */
    parentRunId: text("parent_run_id"),
    /** Language the model was asked to answer in (the requester's locale). */
    locale: text("locale").$type<Locale>().notNull(),
    /** Request parameters as given by the human (focus question, instructions, candidate ids…). */
    input: text("input", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    /** Exactly what the model saw (structured context), kept for transparency and audit. */
    context: text("context", { mode: "json" }).$type<Record<string, unknown>>(),
    contextImages: jsonArray<AiContextImage>("context_images"),
    steps: jsonArray<AiRunStep>("steps"),
    output: text("output", { mode: "json" }).$type<unknown>(),
    dropped: jsonArray<{ path: string; reason: string }>("dropped"),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    /** When a usage-limited run makes sense to retry (ISO). */
    errorRetryAt: text("error_retry_at"),
    usage: text("usage", { mode: "json" }).$type<AiRunUsage>(),
    attempts: integer("attempts").notNull().default(0),
    /** Wall time of the Codex process (successful attempt), for the latency numbers in the health view. */
    modelMs: integer("model_ms"),
    createdAt: text("created_at").notNull(),
    startedAt: text("started_at"),
    finishedAt: text("finished_at"),
    updatedAt: text("updated_at").notNull(),
    /**
     * Liveness of a queued/running run, refreshed every few seconds by the process that owns it. A run whose
     * heartbeat is stale was lost to a restart and is marked `interrupted` (safe with several processes).
     */
    heartbeatAt: text("heartbeat_at"),
  },
  (t) => [
    index("ai_runs_project_idx").on(t.projectId, t.createdAt),
    index("ai_runs_design_idx").on(t.designId, t.createdAt),
    index("ai_runs_version_idx").on(t.versionId),
    index("ai_runs_brief_idx").on(t.briefId, t.createdAt),
    index("ai_runs_requester_idx").on(t.requestedById, t.createdAt),
    index("ai_runs_status_idx").on(t.status),
  ],
);

export const aiProposals = sqliteTable(
  "ai_proposals",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => aiRuns.id, { onDelete: "cascade" }),
    /** The model's own id for the proposal inside the run output (`proposals[].id`). */
    key: text("key").notNull(),
    order: integer("order").notNull(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    designId: text("design_id")
      .notNull()
      .references(() => designs.id, { onDelete: "cascade" }),
    /** The reviewed version the patch applies to. */
    baseVersionId: text("base_version_id")
      .notNull()
      .references(() => versions.id),
    title: text("title").notNull(),
    rationale: text("rationale").notNull(),
    expectedEffect: text("expected_effect").notNull(),
    /** Validated against the base state at creation time (applies cleanly and passes designStateSchema). */
    patch: text("patch", { mode: "json" }).$type<DesignStatePatch>().notNull(),
    changedPartIds: jsonArray<string>("changed_part_ids"),
    status: text("status").$type<"pending" | "accepted" | "rejected">().notNull().default("pending"),
    decidedById: text("decided_by_id").references(() => users.id),
    decidedAt: text("decided_at"),
    /** Optional human reason recorded with a rejection (or the note used on acceptance). */
    decisionNote: text("decision_note"),
    resultingVersionId: text("resulting_version_id").references(() => versions.id),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("ai_proposals_run_key_uq").on(t.runId, t.key),
    index("ai_proposals_design_idx").on(t.designId, t.status),
  ],
);

export const aiObservationNotes = sqliteTable(
  "ai_observation_notes",
  {
    runId: text("run_id")
      .notNull()
      .references(() => aiRuns.id, { onDelete: "cascade" }),
    observationId: text("observation_id").notNull(),
    noteId: text("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: text("created_at").notNull(),
  },
  (t) => [uniqueIndex("ai_observation_notes_uq").on(t.runId, t.observationId)],
);

export type AiRunRow = typeof aiRuns.$inferSelect;
export type AiProposalRow = typeof aiProposals.$inferSelect;
export type AiObservationNoteRow = typeof aiObservationNotes.$inferSelect;
