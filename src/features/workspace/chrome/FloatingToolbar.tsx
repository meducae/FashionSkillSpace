"use client";
/**
 * The studio's floating toolbar — only tools that work, grouped by intent:
 * mode (navigate · pin a note · pattern) · compare · camera (frame, views) · history (undo, redo) ·
 * contextual quick edits (materials for the selected part, the stage's light) · focus.
 */
import { useTranslations } from "next-intl";
import type { Key } from "react-aria-components";
import type { StandardView } from "@/contracts/design-state";
import type { ViewportMode } from "@/contracts/viewport";
import {
  Dialog,
  DialogTrigger,
  IconButton,
  Menu,
  MenuItem,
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
import { PresentationControls } from "../panels/PresentationControls";
import { canRedo, canUndo } from "../state/history";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const VIEWS: StandardView[] = ["front", "back", "left", "right", "three_quarter", "detail"];

export function FloatingToolbar() {
  const t = useTranslations("workspace");
  const { store, caps, actions, lookups } = useWorkspace();
  const { mode, comparing, viewing, undoable, redoable, selectedPartId, focus } = useStore(
    store,
    (s) => ({
      mode: s.mode,
      comparing: !!s.compare,
      viewing: !!s.viewing,
      undoable: canUndo(s.history),
      redoable: canRedo(s.history),
      selectedPartId: s.selectedPartId,
      focus: s.focus,
    }),
    shallowEqual,
  );
  const canAnnotate = caps.has("note.create") || caps.has("note.fit");
  const editsAnything = canEditScope(caps, "part") || canEditScope(caps, "accessory") || canEditScope(caps, "presentation");
  const selectedPart = selectedPartId ? lookups.part(selectedPartId) : undefined;

  return (
    <SoftToolbar aria-label={t("tools.label")} className="pointer-events-auto">
      <ToggleButtonGroup
        variant="rail"
        aria-label={t("tools.modes")}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[mode]}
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
        <ToggleButton id="pattern" iconOnly icon={<WsIcon name="pattern" />} label={t("tools.pattern")} shortcut={SHORTCUT_SPEC["tool.pattern"]} tooltipPlacement="top" />
      </ToggleButtonGroup>
      <ToggleButton
        iconOnly
        icon={<WsIcon name="compare" />}
        label={comparing ? t("tools.compareStop") : t("tools.compare")}
        shortcut={SHORTCUT_SPEC["tool.compare"]}
        tooltipPlacement="top"
        isSelected={comparing}
        onChange={() => actions.toggleCompare()}
      />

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

      {/* Contextual: quick materials for the selected part; the stage's light for the whole look. */}
      {(canEditScope(caps, "part") && selectedPart && !viewing) || canEditScope(caps, "presentation") ? <ToolbarSeparator /> : null}
      {canEditScope(caps, "part") && selectedPart && !viewing && (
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
      )}
      {canEditScope(caps, "presentation") && (
        <DialogTrigger>
          <IconButton label={t("tools.lighting")} icon={<WsIcon name="environment" />} tooltipPlacement="top" variant="quiet" />
          <Popover placement="top">
            <Dialog title={t("inspector.light")} className="w-80">
              <PresentationControls compact />
            </Dialog>
          </Popover>
        </DialogTrigger>
      )}

      <ToolbarSeparator />
      <ToggleButton
        iconOnly
        icon={<WsIcon name="eye" />}
        label={focus ? t("tools.focusExit") : t("tools.focus")}
        shortcut={SHORTCUT_SPEC["view.focus"]}
        tooltipPlacement="top"
        isSelected={focus}
        onChange={() => actions.toggleFocus()}
      />
    </SoftToolbar>
  );
}
