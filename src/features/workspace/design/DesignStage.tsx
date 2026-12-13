"use client";
/**
 * The stage while the Design tab is open (desktop, identity's flats.md §7 + their review): the flat takes the main
 * canvas — Front · Back · 3D in a floating switch, the same order as /create; default Front, the last choice
 * remembered. "3D" shows the garment again with the switch still floating, and leaving the tab returns the stage to
 * 3D. At full size every region is a comfortable target (in a side panel a collar was about 10 px).
 */
import { useTranslations } from "next-intl";
import { ViewSwitch } from "@/ui";
import { GarmentFlat } from "@/features/garment-editor/GarmentFlat";
import { useStore, shallowEqual } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";
import { DesignHistoryBar } from "../panels/DesignPanel";
import { useDesignSession, type DesignView } from "./session";

export function DesignStage() {
  const t = useTranslations("garment");
  const { store } = useWorkspace();
  const { onDesignTab } = useStore(store, (s) => ({ onDesignTab: s.leftTab === "design" && s.leftOpen && !s.focus }), shallowEqual);
  const s = useDesignSession();
  if (!s.hasDesign || !s.spec || !onDesignTab) return null;
  const views = [
    { id: "front", label: t("view.front") },
    { id: "back", label: t("view.back") },
    { id: "3d", label: t("view.3d") },
  ];
  const setView = (v: string) => s.setView(v as DesignView);
  if (s.view === "3d") {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-4 z-30 flex justify-center">
        <ViewSwitch aria-label={t("view.3d")} items={views} selectedKey="3d" onSelectionChange={setView} appearance="floating" className="pointer-events-auto" />
      </div>
    );
  }
  return (
    // The stage canvas is position: relative itself (its switch, chips and toolbar sit inside it): place it with a
    // wrapper rather than overriding its position.
    <div className="absolute inset-0 z-30">
      <GarmentFlat
        spec={s.spec}
        view={s.view}
        views={views}
        onViewChange={setView}
        region={s.region}
        onRegionChange={s.editable ? s.selectRegion : undefined}
        look={s.look}
        measure={s.measure}
        toolbar={<DesignHistoryBar />}
        className="h-full w-full"
      />
    </div>
  );
}
