"use client";
/**
 * Compare: what changed (deterministic diff in human terms), who changed it and why (the versions between the two
 * sides, with authors, roles and design notes). Clicking a part selects it in the viewport.
 */
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { VersionSummary } from "@/contracts/domain";
import { diffStates } from "@/lib/design-state";
import { Button, PanelHeader, PanelSection } from "@/ui";
import { ChangeList } from "../changes/ChangeList";
import { countItems, describeChanges } from "../changes/describe";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

/** Versions on the path from `before` (exclusive) to `after` (inclusive), oldest first; null if not an ancestor. */
function pathBetween(before: string, after: string, version: (id: string) => VersionSummary | undefined, forkOf: (altId: string) => string | null) {
  const out: VersionSummary[] = [];
  let cur = version(after);
  let guard = 0;
  while (cur && guard++ < 500) {
    if (cur.id === before) return out.reverse();
    out.push(cur);
    const parentId = cur.parentId ?? forkOf(cur.alternativeId);
    cur = parentId ? version(parentId) : undefined;
  }
  return null;
}

export function ComparePanel() {
  const t = useTranslations("workspace");
  const tr = useTranslations("roles");
  const format = useFormatter();
  const { boot, store, versions, lookups, actions } = useWorkspace();
  const { compare, working } = useStore(store, (s) => ({ compare: s.compare, working: s.history.present }), shallowEqual);

  const data = useMemo(() => {
    if (!compare) return null;
    const before = versions.peek(compare.beforeId);
    const afterDetail = compare.afterId === "working" ? null : versions.peek(compare.afterId);
    const afterState = compare.afterId === "working" ? working : afterDetail?.state;
    if (!before || !afterState) return null;
    const groups = describeChanges(diffStates(before.state, afterState), lookups.describeContext(afterState));
    const forkOf = (altId: string) => boot.design.alternatives.find((a) => a.id === altId)?.forkedFromVersionId ?? null;
    const endId = compare.afterId === "working" ? (store.get().base?.id ?? null) : compare.afterId;
    const path = endId ? pathBetween(before.id, endId, lookups.version, forkOf) : null;
    return { before, afterDetail, groups, path };
  }, [compare, working, versions, lookups, boot.design.alternatives, store]);

  if (!compare) return null;
  const label = (id: string | "working") => (id === "working" ? t("compare.working") : `V${lookups.version(id)?.number ?? "?"}`);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PanelHeader
        title={t("comparePanel.title")}
        meta={`${label(compare.beforeId)} → ${label(compare.afterId)}`}
        actions={
          <Button variant="quiet" size="xs" icon={<WsIcon name="close" />} onPress={() => actions.stopCompare()}>
            {t("compare.close")}
          </Button>
        }
      />
      {!data ? (
        <p className="px-3 py-4 text-ui-sm text-ink-3">{t("errors.versionLoad")}</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PanelSection title={t("comparePanel.changes", { count: countItems(data.groups) })}>
            <div className="px-3 pb-3">
              <ChangeList
                groups={data.groups}
                onSubject={(g) => {
                  if (g.subjectId) {
                    actions.selectPart(g.subjectId);
                    actions.frame();
                  }
                }}
              />
            </div>
          </PanelSection>
          <PanelSection title={t("comparePanel.whoWhy")}>
            <ol className="flex flex-col gap-3 px-3 pb-3">
              {(data.path ?? (data.afterDetail ? [data.afterDetail] : [])).map((v) => (
                <li key={v.id} className="flex flex-col gap-1 border-l border-line pl-3">
                  <div className="flex items-baseline gap-2 text-ui-xs text-ink-3">
                    <span className="font-mono text-ink-2">V{v.number}</span>
                    <span className="text-ink-2">{v.author.name}</span>
                    <time dateTime={v.createdAt} className="ml-auto">
                      {format.dateTime(new Date(v.createdAt), { dateStyle: "medium" })}
                    </time>
                  </div>
                  <p className="text-ui-sm text-ink">{v.note || t("comparePanel.noNote")}</p>
                  {v.credits.length > 0 && (
                    <p className="text-ui-xs text-ink-3">
                      {v.credits
                        .map((c) => `${lookups.user(c.userId)?.name ?? c.userId} · ${tr(`roles.${c.role}.short`)}`)
                        .join(", ")}
                    </p>
                  )}
                  {v.origin !== "manual" && <p className="text-ui-xs text-ink-3">{t(`timeline.origin.${v.origin}`)}</p>}
                </li>
              ))}
              {compare.afterId === "working" && (
                <li className="flex flex-col gap-1 border-l border-dashed border-accent pl-3">
                  <span className="text-ui-xs text-ink-2">{t("compare.working")}</span>
                  <p className="text-ui-sm text-ink-3">{t("comparePanel.workingNote")}</p>
                </li>
              )}
              {data.path === null && <li className="text-ui-xs text-ink-3">{t("comparePanel.differentLines")}</li>}
            </ol>
          </PanelSection>
        </div>
      )}
    </div>
  );
}
