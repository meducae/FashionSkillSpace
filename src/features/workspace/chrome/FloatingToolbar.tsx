"use client";
/**
 * The studio's floating toolbar (UX v3: basics first). Always: rotate · pin a note | reset view · views | undo · redo.
 * Under "More": compare versions, pattern pieces, focus mode (their shortcuts still work). The quick materials popover
 * appears only while the inspector is hidden (focus mode or the panel put away); scene and light live in the inspector.
 */
import { useTranslations } from "next-intl";
import type { Key, Selection } from "react-aria-components";
import type { StandardView } from "@/contracts/design-state";
import type { ViewportMode } from "@/contracts/viewport";
import {
  Dialog,
  DialogTrigger,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  FloatingToolbar as SoftToolbar,
  ToolbarSeparator,
} from "@/ui";
import { canEditScope } from "../controller";
import { SHORTCUT_SPEC } from "../keyboard/shortcuts";
import { MaterialQuickPick } from "../panels/MaterialQuickPick";
import { canRedo, canUndo } from "../state/history";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const VIEWS: StandardView[] = ["front", "back", "left", "right", "three_quarter", "detail"];
type MoreKey = "compare" | "pattern" | "focus";

export function FloatingToolbar() {
  const t = useTranslations("workspace");
  const { store, caps, actions, lookups } = useWorkspace();
  const { mode, comparing, viewing, undoable, redoable, selectedPartId, focus, inspectorHidden } = useStore(
    store,
    (s) => ({
      mode: s.mode,
      comparing: !!s.compare,
      viewing: !!s.viewing,
      undoable: canUndo(s.history),
      redoable: canRedo(s.history),
      selectedPartId: s.selectedPartId,
      focus: s.focus,
      inspectorHidden: s.focus || !s.rightOpen || s.rightTab !== "inspector",
    }),
    shallowEqual,
  );
  const canAnnotate = caps.has("note.create") || caps.has("note.fit");
  const editsAnything = canEditScope(caps, "part") || canEditScope(caps, "accessory") || canEditScope(caps, "presentation");
  const selectedPart = selectedPartId ? lookups.part(selectedPartId) : undefined;
  const on: MoreKey[] = [...(comparing ? (["compare"] as const) : []), ...(mode === "pattern" ? (["pattern"] as const) : []), ...(focus ? (["focus"] as const) : [])];
  const toggle = (key: MoreKey) => {
    if (key === "compare") actions.toggleCompare();
    else if (key === "pattern") actions.setMode(mode === "pattern" ? "navigate" : "pattern");
    else actions.toggleFocus();
  };

  return (
    <SoftToolbar aria-label={t("tools.label")} className="pointer-events-auto">
      <ToggleButtonGroup
        variant="rail"
        aria-label={t("tools.modes")}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[mode === "pattern" ? "navigate" : mode]}
        onSelectionChange={(keys: Set<Key>) => {
          const next = [...keys][0] as ViewportMode | undefined;
          if (next) actions.setMode(next);
        }}
      >
        <ToggleButton id="navigate" iconOnly icon={<WsIcon name="navigate" />} label={t("tools.navigate")} shortcut={SHORTCUT_SPEC["tool.navigate"]} tooltipPlacement="top" />
        {canAnnotate && (
          <ToggleButton
            id="annotate"
            iconOnly
            icon={<WsIcon name="annotate" />}
            label={t("tools.annotate")}
            shortcut={SHORTCUT_SPEC["tool.annotate"]}
            tooltipPlacement="top"
            isDisabled={viewing}
          />
        )}
      </ToggleButtonGroup>

      <ToolbarSeparator />
      <IconButton label={t("tools.frame")} icon={<WsIcon name="frame" />} shortcut={SHORTCUT_SPEC["view.frame"]} tooltipPlacement="top" variant="quiet" onPress={() => actions.frame()} />
      <MenuTrigger>
        <IconButton label={t("tools.views")} icon={<WsIcon name="views" />} tooltipPlacement="top" variant="quiet" />
        <Menu placement="top" onAction={(key) => actions.setView(String(key) as StandardView)}>
          {VIEWS.map((v) => (
            <MenuItem key={v} id={v} shortcut={SHORTCUT_SPEC[`view.${v}`]}>
              {t(`views.${v}`)}
            </MenuItem>
          ))}
        </Menu>
      </MenuTrigger>

      {editsAnything && (
        <>
          <ToolbarSeparator />
          <IconButton
            label={t("actions.undo")}
            icon={<WsIcon name="undo" />}
            shortcut={SHORTCUT_SPEC["edit.undo"]}
            tooltipPlacement="top"
            variant="quiet"
            isDisabled={!undoable || viewing}
            onPress={() => actions.undo()}
          />
          <IconButton
            label={t("actions.redo")}
            icon={<WsIcon name="redo" />}
            shortcut={SHORTCUT_SPEC["edit.redo"]}
            tooltipPlacement="top"
            variant="quiet"
            isDisabled={!redoable || viewing}
            onPress={() => actions.redo()}
          />
        </>
      )}

      {/* With the inspector out of sight, the selected part's fabric and colour stay one click away. */}
      {canEditScope(caps, "part") && selectedPart && !viewing && inspectorHidden && (
        <>
          <ToolbarSeparator />
          <DialogTrigger>
            <IconButton label={t("tools.materials", { part: selectedPart.name })} icon={<WsIcon name="fabric" />} tooltipPlacement="top" variant="quiet" />
            <Popover placement="top">
              <Dialog title={selectedPart.name} className="w-80">
                <div className="-mx-1 max-h-[min(52dvh,420px)] overflow-y-auto px-1">
                  <MaterialQuickPick partId={selectedPart.id} />
                </div>
              </Dialog>
            </Popover>
          </DialogTrigger>
        </>
      )}

      <ToolbarSeparator />
      <MenuTrigger>
        <IconButton label={t("tools.more")} icon={<WsIcon name="more" />} tooltipPlacement="top" variant="quiet" />
        <Menu
          placement="top"
          selectionMode="multiple"
          selectedKeys={on}
          onSelectionChange={(keys: Selection) => {
            if (keys === "all") return;
            const next = new Set([...keys].map(String));
            for (const key of ["compare", "pattern", "focus"] as const) if (next.has(key) !== on.includes(key)) toggle(key);
          }}
        >
          <MenuItem id="compare" shortcut={SHORTCUT_SPEC["tool.compare"]}>
            {t("tools.compare")}
          </MenuItem>
          <MenuItem id="pattern" shortcut={SHORTCUT_SPEC["tool.pattern"]}>
            {t("tools.pattern")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem id="focus" shortcut={SHORTCUT_SPEC["view.focus"]}>
            {t("tools.focus")}
          </MenuItem>
        </Menu>
      </MenuTrigger>
    </SoftToolbar>
  );
}
