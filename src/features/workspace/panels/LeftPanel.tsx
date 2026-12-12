"use client";
import { useTranslations } from "next-intl";
import type { Key } from "react-aria-components";
import { Tab, TabList, TabPanel, Tabs } from "@/ui";
import { useStore } from "../state/store";
import type { LeftTab } from "../state/workspace";
import { useWorkspace } from "../WorkspaceContext";
import { LibraryPanel } from "./LibraryPanel";
import { LookPanel } from "./LookPanel";
import { PartsPanel } from "./PartsPanel";

export function LeftPanel() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  const tab = useStore(store, (s) => s.leftTab);
  return (
    <aside aria-label={t("panels.left")} className="flex h-full min-h-0 flex-col border-r border-line bg-surface">
      <Tabs selectedKey={tab} onSelectionChange={(k: Key) => actions.setLeftTab(k as LeftTab)} className="flex min-h-0 flex-1 flex-col">
        <TabList aria-label={t("panels.left")} className="shrink-0 px-2">
          <Tab id="parts">{t("tabs.parts")}</Tab>
          <Tab id="look">{t("tabs.look")}</Tab>
          <Tab id="library">{t("tabs.library")}</Tab>
        </TabList>
        <TabPanel id="parts" className="min-h-0 flex-1 overflow-y-auto">
          <PartsPanel />
        </TabPanel>
        <TabPanel id="look" className="min-h-0 flex-1 overflow-y-auto">
          <LookPanel />
        </TabPanel>
        <TabPanel id="library" className="flex min-h-0 flex-1 flex-col">
          <LibraryPanel />
        </TabPanel>
      </Tabs>
    </aside>
  );
}
