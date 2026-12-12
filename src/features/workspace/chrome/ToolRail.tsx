"use client";
/** Vertical tool rail: Navigate V · Annotate N · Pattern view P · Compare C, then frame and standard views. */
import { useTranslations } from "next-intl";
import type { Key } from "react-aria-components";
import type { StandardView } from "@/contracts/design-state";
import type { ViewportMode } from "@/contracts/viewport";
import { IconButton, MenuItem, Menu, MenuTrigger, ToggleButton, ToggleButtonGroup, Toolbar, ToolbarSeparator } from "@/ui";
import { SHORTCUT_SPEC } from "../keyboard/shortcuts";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const VIEWS: StandardView[] = ["front", "back", "left", "right", "three_quarter", "detail"];

export function ToolRail() {
  const t = useTranslations("workspace");
  const { store, caps, actions } = useWorkspace();
  const { mode, comparing, viewing } = useStore(
    store,
    (s) => ({ mode: s.mode, comparing: !!s.compare, viewing: !!s.viewing }),
    shallowEqual,
  );
  const canAnnotate = caps.has("note.create") || caps.has("note.fit");

  return (
    <Toolbar
      aria-label={t("tools.label")}
      orientation="vertical"
      className="flex w-11 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface py-2"
    >
      <ToggleButtonGroup
        aria-label={t("tools.modes")}
        variant="rail"
        orientation="vertical"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[mode]}
        onSelectionChange={(keys: Set<Key>) => {
          const next = [...keys][0] as ViewportMode | undefined;
          if (next) actions.setMode(next);
        }}
      >
        <ToggleButton id="navigate" iconOnly icon={<WsIcon name="navigate" />} label={t("tools.navigate")} shortcut={SHORTCUT_SPEC["tool.navigate"]} tooltipPlacement="right" />
        {canAnnotate && (
          <ToggleButton
            id="annotate"
            iconOnly
            icon={<WsIcon name="annotate" />}
            label={t("tools.annotate")}
            shortcut={SHORTCUT_SPEC["tool.annotate"]}
            tooltipPlacement="right"
            isDisabled={viewing}
          />
        )}
        <ToggleButton id="pattern" iconOnly icon={<WsIcon name="pattern" />} label={t("tools.pattern")} shortcut={SHORTCUT_SPEC["tool.pattern"]} tooltipPlacement="right" />
      </ToggleButtonGroup>
      <IconButton
        label={comparing ? t("tools.compareStop") : t("tools.compare")}
        icon={<WsIcon name="compare" />}
        shortcut={SHORTCUT_SPEC["tool.compare"]}
        tooltipPlacement="right"
        variant="quiet"
        isSelected={comparing}
        onPress={() => actions.toggleCompare()}
      />
      <ToolbarSeparator />
      <IconButton
        label={t("tools.frame")}
        icon={<WsIcon name="frame" />}
        shortcut={SHORTCUT_SPEC["view.frame"]}
        tooltipPlacement="right"
        variant="quiet"
        onPress={() => actions.frame()}
      />
      <MenuTrigger>
        <IconButton label={t("tools.views")} icon={<WsIcon name="views" />} tooltipPlacement="right" variant="quiet" />
        <Menu placement="end top" onAction={(key) => actions.setView(String(key) as StandardView)}>
          {VIEWS.map((v) => (
            <MenuItem key={v} id={v} shortcut={SHORTCUT_SPEC[`view.${v}`]}>
              {t(`views.${v}`)}
            </MenuItem>
          ))}
        </Menu>
      </MenuTrigger>
    </Toolbar>
  );
}
