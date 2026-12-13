/**
 * The shape every AI capability implements. OWNER: atelier-ai.
 *
 *   scope()    synchronous authorisation + id resolution, BEFORE a run row exists (403/404 never create runs)
 *   build()    the structured context the model will see (DB reads; the run's real "context" step)
 *   images()   rendered views for the model (creative review only; the "views" step)
 *   prompt()   the task prompt for the built context
 *   validate() reference validation of the parsed output (drops are recorded)
 *   persist()  side records after success (e.g. proposals), inside the run's final write
 */
import type { z } from "zod";
import type { AiRunKind } from "@/contracts/ai";
import type { Locale } from "@/contracts/domain";
import type { Subject } from "@/server/authz";
import type { Ctx } from "@/server/context";
import type { AiContextSummary } from "@/features/ai/api-types";
import type { CodexImage } from "../codex/runner";
import type { AiContextImage } from "../schema";
import type { Dropped, SalvageSpec } from "../structured";

export interface RunScope {
  projectId: string | null;
  designId: string | null;
  versionId: string | null;
  briefId: string | null;
}

export interface TaskEnv {
  ctx: Ctx;
  subject: Subject;
  locale: Locale;
}

export interface BuiltContext {
  /** Persisted on the run: exactly what the model saw. */
  context: Record<string, unknown>;
  /** Rendered views to attach (metadata; bytes are loaded by images()). */
  views: AiContextImage[];
  /** Language-neutral facts for the "context" step detail. */
  stats: Record<string, number>;
  /** Server-only data for validation/persistence (never persisted, never sent to the model). */
  internal?: unknown;
}

export interface Validated<O> {
  output: O;
  dropped: Dropped[];
  /** Task-specific data handed to persist() (e.g. validated proposal states). */
  extra?: unknown;
}

export interface TaskDefinition<I, O> {
  kind: AiRunKind;
  outputSchema: z.ZodType<O>;
  salvage: SalvageSpec;
  scope(env: TaskEnv, input: I): RunScope;
  build(env: TaskEnv, input: I): Promise<BuiltContext>;
  images?(env: TaskEnv, views: AiContextImage[]): Promise<CodexImage[]>;
  prompt(built: BuiltContext, input: I, locale: Locale): string;
  validate(output: O, built: BuiltContext, env: TaskEnv, input: I): Validated<O>;
  persist?(env: TaskEnv, runId: string, built: BuiltContext, validated: Validated<O>, at: string): void;
  summarize(context: Record<string, unknown>, views: AiContextImage[]): AiContextSummary;
}
