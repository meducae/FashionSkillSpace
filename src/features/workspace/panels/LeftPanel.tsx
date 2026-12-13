"use client";
import { useTranslations } from "next-intl";
import type { Key } from "react-aria-components";
import { Tab, TabList, TabPanel, Tabs } from "@/ui";
import { useStore } from "../state/store";
import type { LeftTab } from "../state/workspace";
import { useWorkspace } from "../WorkspaceContext";
import { LookPanel } from "./LookPanel";
import { PartsPanel } from "./PartsPanel";

export function LeftPanel() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  const stored = useStore(store, (s) => s.leftTab);
  // The library is no longer a tab (UX v3): fabrics are in the inspector, accessories under Accessories → Add.
  const tab = stored === "library" ? "parts" : stored;
  return (
    <aside aria-label={t("panels.left")} className="flex h-full min-h-0 flex-col">
      <Tabs selectedKey={tab} onSelectionChange={(k: Key) => actions.setLeftTab(k as LeftTab)} className="flex min-h-0 flex-1 flex-col">
        <TabList aria-label={t("panels.left")} className="shrink-0 px-3 pt-2">
          <Tab id="parts">{t("tabs.parts")}</Tab>
          <Tab id="look">{t("tabs.look")}</Tab>
        </TabList>
        <TabPanel id="parts" className="min-h-0 flex-1 overflow-y-auto">
          <PartsPanel />
        </TabPanel>
        <TabPanel id="look" className="min-h-0 flex-1 overflow-y-auto">
          <LookPanel />
        </TabPanel>
      </Tabs>
    </aside>
  );
}
