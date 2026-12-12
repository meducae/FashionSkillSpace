/**
 * Change note (`change_note`): narrates the deterministic diff between the parent version and the working
 * state into an editable design-note draft. The diff is computed here with diffStates — never taken from
 * the client. The working state is private, so these runs are visible to their requester only.
 * OWNER: atelier-ai.
 */
import { and, eq, inArray } from "drizzle-orm";
import { changeNoteSchema, type ChangeNote } from "@/contracts/ai";
import { createInitialState, diffStates } from "@/lib/design-state";
import { requireProject } from "@/server/authz";
import { assets, designs, notes, projectMembers, versions } from "@/server/db/schema";
import { loadUserSummaries } from "@/server/dto/people";
import { loadAssetRows, parseState } from "@/server/dto/versions";
import { AppError } from "@/server/errors";
import type { ChangeNoteRequest } from "@/features/ai/api-types";
import { fabricIndex, loadLibraryCatalog } from "../catalog";
import { humanizeChanges } from "../humanize";
import { buildChangeNotePrompt } from "../prompts/change-note";
import type { TaskDefinition, TaskEnv } from "./types";

function loadTarget(env: TaskEnv, input: ChangeNoteRequest) {
  const db = env.ctx.db;
  const design = db.select().from(designs).where(eq(designs.id, input.designId)).get();
  if (!design) throw new AppError("not_found", "design not found");
  requireProject(db, env.subject, design.projectId, "ai.use");
  const base = input.baseVersionId
    ? db.select().from(versions).where(eq(versions.id, input.baseVersionId)).get()
    : undefined;
  if (input.baseVersionId && (!base || base.designId !== design.id)) {
    throw new AppError("invalid_input", "baseVersionId does not belong to this design");
  }
  let baseState;
  if (base) baseState = parseState(base);
  else {
    const asset = db.select().from(assets).where(eq(assets.id, design.baseAssetId)).get();
    if (!asset) throw new AppError("not_found", "base asset not found");
    baseState = createInitialState({ assetId: asset.id, blobHash: asset.blobHash });
  }
  // The working state comes from the client: every asset it names must be one this project may use
  // (a library asset or this project's own) — otherwise its names would leak into the narration.
  const assetIds = [...new Set([input.state.base.assetId, ...input.state.accessories.map((a) => a.assetId)])];
  const usable = loadAssetRows(db, assetIds);
  for (const assetId of assetIds) {
    const asset = usable.get(assetId);
    if (!asset || (asset.projectId !== null && asset.projectId !== design.projectId)) {
      throw new AppError("invalid_input", "the working state references an asset this project cannot use");
    }
  }
  const diff = diffStates(baseState, input.state);
  // Checked before a run exists: there is nothing to narrate.
  if (diff.length === 0) throw new AppError("invalid_input", "nothing changed since the base version");
  return { design, base, baseState, diff };
}

export const changeNoteTask: TaskDefinition<ChangeNoteRequest, ChangeNote> = {
  kind: "change_note",
  outputSchema: changeNoteSchema,
  salvage: {},

  scope(env, input) {
    const { design } = loadTarget(env, input);
    return { projectId: design.projectId, designId: design.id, versionId: input.baseVersionId, briefId: null };
  },

  async build(env, input) {
    const db = env.ctx.db;
    const { design, base, baseState, diff } = loadTarget(env, input);

    const rows = loadAssetRows(db, [input.state.base.assetId, design.baseAssetId, ...input.state.accessories.map((a) => a.assetId)]);
    const manifest = (rows.get(input.state.base.assetId) ?? rows.get(design.baseAssetId))?.manifest;
    const partNames = new Map((manifest?.parts ?? []).map((p) => [p.id, p.name || p.id]));
    const fabrics = fabricIndex(await loadLibraryCatalog());
    const changes = humanizeChanges(diff, {
      part: (id) => partNames.get(id) ?? id,
      fabric: (id) => fabrics.get(id),
      accessory: (id) => {
        const placement = [...input.state.accessories, ...baseState.accessories].find((a) => a.id === id);
        const row = placement ? rows.get(placement.assetId) : undefined;
        return row?.names?.[env.locale] || row?.name || id;
      },
      locale: env.locale,
    });

    const noteIds = [...new Set(input.addressesNoteIds ?? [])];
    const answered = noteIds.length
      ? db.select().from(notes).where(and(inArray(notes.id, noteIds), eq(notes.designId, design.id))).all()
      : [];
    const authors = loadUserSummaries(
      db,
      answered.map((n) => n.authorId),
    );
    const authorRoles = new Map(
      answered.length
        ? db
            .select({ userId: projectMembers.userId, roles: projectMembers.roles })
            .from(projectMembers)
            .where(eq(projectMembers.projectId, design.projectId))
            .all()
            .map((m) => [m.userId, m.roles[0] ?? null])
        : [],
    );
    const addresses = answered.map((n) => ({
      number: n.number,
      kind: n.kind,
      author: n.authorId ? (authors.get(n.authorId)?.name ?? null) : null,
      role: n.authorId ? (authorRoles.get(n.authorId) ?? null) : null,
      body: n.body.length > 300 ? `${n.body.slice(0, 299)}…` : n.body,
    }));
    return {
      context: {
        piece: { title: design.title, category: design.category },
        baseVersion: base?.number ?? null,
        changes: changes.slice(0, 60),
        moreChanges: Math.max(0, changes.length - 60),
        intent: input.intent || null,
        addresses,
      },
      views: [],
      stats: { changes: diff.length },
    };
  },

  prompt(built, _input, locale) {
    return buildChangeNotePrompt({ context: built.context, locale });
  },

  validate(output) {
    return { output: { note: output.note.trim() }, dropped: [] };
  },

  summarize(context) {
    const c = context as { changes: unknown[]; moreChanges: number; baseVersion: number | null };
    return { kind: "change_note", changes: c.changes.length + (c.moreChanges ?? 0), baseVersion: c.baseVersion };
  },
};
