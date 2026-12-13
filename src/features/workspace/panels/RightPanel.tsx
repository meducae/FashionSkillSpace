"use client";
import { useTranslations } from "next-intl";
import type { Key } from "react-aria-components";
import { AI_AVAILABLE, CreativeDirectorPanel } from "../integrations/ai";
import { Tab, TabList, TabPanel, Tabs } from "@/ui";
import { shallowEqual, useStore } from "../state/store";
import { isDirty, type RightTab } from "../state/workspace";
import { useWorkspace } from "../WorkspaceContext";
import { ComparePanel } from "./ComparePanel";
import { Inspector } from "./Inspector";
import { NotesPanel } from "./NotesPanel";

/** The Creative Director for this piece (right panel on desktop; on phones a sheet that carries the title: `embedded`). */
export function AiPanel({ embedded = false }: { embedded?: boolean } = {}) {
  const { boot, store, actions, versions } = useWorkspace();
  const { base, dirty, selectedPartId, mannequinFits } = useStore(
    store,
    (s) => ({
      base: s.base,
      dirty: isDirty(s),
      selectedPartId: s.selectedPartId,
      // The engine's dress-form verdict (QA-040); unknown until the viewport has loaded the garment.
      mannequinFits: s.viewport.kind === "ready" ? s.mannequinFits : undefined,
    }),
    shallowEqual,
  );
  const { lookups } = useWorkspace();
  return (
    <CreativeDirectorPanel
      projectId={boot.project.id}
      designId={boot.design.id}
      versionId={base?.id ?? null}
      versionNumber={base?.number ?? null}
      workingIsDirty={dirty}
      mannequinFits={mannequinFits}
      viewerCapabilities={boot.project.viewerCapabilities}
      selectedPartId={selectedPartId}
      selectedPartName={selectedPartId ? (lookups.part(selectedPartId)?.name ?? null) : null}
      ensureVersionPreviews={(versionId) => actions.ensureVersionPreviews(versionId)}
      onPreview={(p) =>
        actions.previewState(p ? { state: p.state, label: p.title, sourceId: p.proposalId } : null)
      }
      onAccepted={async (version) => {
        actions.previewState(null);
        try {
          const detail = await versions.load(version.id);
          actions.followHead(detail);
        } finally {
          actions.refresh();
        }
      }}
      onFocusPart={(partId) => {
        actions.selectPart(partId);
        actions.frame();
      }}
      onRequestAnchor={(o) => actions.requestAnchor(o)}
      onShowView={(view) => actions.setView(view)}
      // UX v3: one short, actionable card first (desktop panel and phone sheet alike).
      layout="compact"
      embedded={embedded}
      // Phones: step the sheet down to peek before a 3D preview or camera move, so the garment is in view.
      onRequestViewport={() => {
        if (store.get().sheet) store.set({ sheetSnap: 0 });
      }}
      className="min-h-0 flex-1"
    />
  );
}

export function RightPanel() {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const tab = useStore(store, (s) => s.rightTab);
  const comparing = useStore(store, (s) => s.compare !== null);
  const openNotes = boot.notes.filter((n) => !n.parentId && !n.resolvedAt).length;
  return (
    <aside aria-label={t("panels.right")} className="flex h-full min-h-0 flex-col">
      {comparing ? <ComparePanel /> : (
      <Tabs selectedKey={tab} onSelectionChange={(k: Key) => actions.setRightTab(k as RightTab)} className="flex min-h-0 flex-1 flex-col">
        <TabList aria-label={t("panels.right")} className="shrink-0 px-3 pt-2">
          <Tab id="inspector">{t("tabs.inspector")}</Tab>
          <Tab id="notes">
            {t("tabs.notes")}
            {openNotes > 0 && <span className="ml-1 font-mono text-ui-xs text-ink-3">{openNotes}</span>}
          </Tab>
          {AI_AVAILABLE && <Tab id="ai">{t("tabs.ai")}</Tab>}
        </TabList>
        <TabPanel id="inspector" className="min-h-0 flex-1 overflow-y-auto">
          <Inspector />
        </TabPanel>
        <TabPanel id="notes" className="flex min-h-0 flex-1 flex-col">
          <NotesPanel />
        </TabPanel>
        {AI_AVAILABLE && (
          <TabPanel id="ai" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <AiPanel />
          </TabPanel>
        )}
      </Tabs>
      )}
    </aside>
  );
}
