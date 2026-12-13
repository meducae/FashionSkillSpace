"use client";
/** Below 1024 px the atelier is read-only: the piece in 3D and its notes, with an honest explanation. */
import { useDates } from "./ui/dates";
import { useTranslations } from "next-intl";
import { Link } from "@/ui";
import { useStore } from "./state/store";
import { WsIcon } from "./ui/icons";
import { ViewportHost, resolveBlobUrl } from "./viewport/ViewportHost";
import { useWorkspace } from "./WorkspaceContext";
import { displayPartName } from "./data/part-name";
import { usePartNames } from "./data/usePartNames";

export function NarrowWorkspace() {
  const t = useTranslations("workspace");
  const dates = useDates();
  const { boot, store, lookups } = useWorkspace();
  const partNames = usePartNames();
  const state = useStore(store, (s) => s.base?.state ?? s.history.present);
  const base = useStore(store, (s) => s.base);
  const notes = boot.notes.filter((n) => !n.parentId && !n.resolvedAt);

  return (
    <div className="flex min-h-dvh flex-col overflow-y-auto">
      <header className="flex flex-col gap-1 border-b border-line bg-surface px-4 py-3">
        <Link href={`/projects/${boot.project.id}`} variant="quiet" className="text-ui-sm text-ink-2">
          {boot.project.title}
        </Link>
        <h1 className="text-ui-lg text-ink">{boot.design.title}</h1>
        {base && <p className="font-mono text-ui-xs text-ink-3">V{base.number} · {base.author.name}</p>}
      </header>
      <p className="flex items-start gap-2 border-b border-line bg-surface-2 px-4 py-3 text-ui-sm text-ink-2" role="note">
        <WsIcon name="lock" className="mt-0.5 shrink-0" />
        {t("narrow.message")}
      </p>
      <div className="h-[55dvh] shrink-0 bg-bg">
        <ViewportHost state={state} manifest={boot.baseAsset.manifest} resolveBlobUrl={resolveBlobUrl} mode="navigate" className="h-full w-full" />
      </div>
      <section aria-labelledby="narrow-notes" className="flex flex-col">
        <h2 id="narrow-notes" className="border-b border-line px-4 py-2 text-label text-ink-3 uppercase">
          {t("narrow.notes", { count: notes.length })}
        </h2>
        {notes.length === 0 ? (
          <p className="px-4 py-4 text-ui-sm text-ink-3">{t("notes.emptyTitle")}</p>
        ) : (
          <ul>
            {notes.map((n) => (
              <li key={n.id} className="flex flex-col gap-1 border-b border-line px-4 py-3">
                <div className="flex items-baseline gap-2 text-ui-xs text-ink-3">
                  <span className="font-mono text-ink-2">{n.number}</span>
                  <span>{n.kind === "ai" ? t("notes.aiAuthor") : (n.author?.name ?? t("someone"))}</span>
                  {n.anchor?.partId && <span>· {lookups.part(n.anchor.partId)?.name ?? displayPartName(null, n.anchor.partId, partNames)}</span>}
                  <time dateTime={n.createdAt} className="ml-auto">
                    {dates.date(n.createdAt)}
                  </time>
                </div>
                <p className="text-ui-sm whitespace-pre-wrap text-ink">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
