"use client";
import { useState } from "react";
import type { Selection } from "react-aria-components";
import { Group, Panel } from "react-resizable-panels";
import {
  AvatarStack,
  Button,
  ColorSwatchButton,
  ContextualToolbar,
  FloatingToolbar,
  GridList,
  GridListItem,
  IconButton,
  MaterialTile,
  NumberField,
  PanelHeader,
  PanelSection,
  PropertyList,
  PropertyRow,
  ResizeHandle,
  Slider,
  StatusTag,
  Surface,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  ToolbarSeparator,
} from "@/ui";
import { Icon } from "@/icons";
import { SPECIMEN_PALETTE } from "./section-inputs";
import { PartsTree } from "./section-structure";
import { Section } from "./kit";

const TWO_DP = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

/**
 * A greyscale twill texture drawn for this internal page, so the tintable-fabric preview (MaterialTile `tint`) can be
 * shown before the library ships texture thumbnails.
 */
export const TWILL_SRC =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 8 8"><rect width="8" height="8" fill="#eeeeee"/>' +
      '<path d="M0 8L8 0M-2 2L2 -2M6 10L10 6" stroke="#c9c9c9" stroke-width="1.6"/></svg>',
  );

/** Specimen fabrics: one tintable texture (previewed in the part's colour) and two flat-colour tiles. */
const FABRICS = [
  {
    id: "linen",
    name: "Washed linen",
    meta: "Linen · 210 g/m²",
    src: TWILL_SRC,
    tintable: true,
    color: null,
  },
  {
    id: "wool",
    name: "Wool gabardine",
    meta: "Wool · 260 g/m²",
    src: null,
    tintable: false,
    color: "#5b5a55",
  },
  {
    id: "silk",
    name: "Silk crêpe",
    meta: "Silk · 90 g/m²",
    src: null,
    tintable: false,
    color: "#8e2a1e",
  },
];

function Inspector() {
  const [colour, setColour] = useState("#8e2a1e");
  const [rough, setRough] = useState(0.62);
  const [scale, setScale] = useState(1);
  const [fabric, setFabric] = useState<Selection>(new Set(["linen"]));
  return (
    <div className="flex h-full flex-col bg-surface">
      <PanelHeader
        title="Sleeve, left"
        meta="V12"
        actions={
          <IconButton
            label="More actions"
            icon={<Icon name="more" />}
            size="xs"
          />
        }
      />
      <Tabs className="min-h-0 flex-1">
        <TabList aria-label="Inspector" className="mx-(--ui-panel-px)">
          <Tab id="design">Design</Tab>
          <Tab id="notes">Notes</Tab>
          <Tab id="history">History</Tab>
        </TabList>
        <TabPanel id="design" className="overflow-y-auto pt-2">
          <PanelSection
            title="Material"
            actions={
              <IconButton
                label="Reset material"
                icon={<Icon name="restore" />}
                size="xs"
              />
            }
          >
            <GridList
              aria-label="Fabric"
              layout="grid"
              columns={76}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={fabric}
              onSelectionChange={setFabric}
              items={FABRICS}
              className="mb-2"
            >
              {(f) => (
                <GridListItem id={f.id} textValue={f.name} indicator="content">
                  <MaterialTile
                    name={f.name}
                    meta={f.meta}
                    src={f.src}
                    color={f.color}
                    tint={f.tintable ? colour : null}
                    size="sm"
                  />
                </GridListItem>
              )}
            </GridList>
            <ColorSwatchButton
              label="Colour"
              labelPosition="side"
              size="sm"
              value={colour}
              onChange={setColour}
              palette={SPECIMEN_PALETTE}
            />
            <Slider
              label="Roughness"
              labelPosition="side"
              value={rough}
              onChange={setRough}
              minValue={0}
              maxValue={1}
              step={0.01}
              formatOptions={TWO_DP}
              valueField
            />
            <Slider
              label="Sheen"
              labelPosition="side"
              defaultValue={0.2}
              minValue={0}
              maxValue={1}
              step={0.01}
              formatOptions={TWO_DP}
              valueField
            />
            <NumberField
              label="Pattern scale"
              labelPosition="side"
              size="sm"
              value={scale}
              onChange={setScale}
              minValue={0.05}
              maxValue={20}
              step={0.05}
              formatOptions={TWO_DP}
            />
            <Switch defaultSelected labelFirst className="mt-1">
              Show seams
            </Switch>
          </PanelSection>
          <PanelSection title="Part" defaultExpanded={false}>
            <PropertyList>
              <PropertyRow label="Triangles" value="12 430" />
              <PropertyRow label="UV set" value="UV0 · non-overlapping" />
              <PropertyRow label="Sign-off">
                <StatusTag status="open" />
              </PropertyRow>
            </PropertyList>
          </PanelSection>
          <PanelSection title="Parts" defaultExpanded={false}>
            <PartsTree />
          </PanelSection>
        </TabPanel>
        <TabPanel
          id="notes"
          className="p-(--ui-panel-px) text-ui-sm text-ink-3"
        >
          Notes appear here.
        </TabPanel>
        <TabPanel
          id="history"
          className="p-(--ui-panel-px) text-ui-sm text-ink-3"
        >
          Versions appear here.
        </TabPanel>
      </Tabs>
    </div>
  );
}

function Viewport() {
  const [tool, setTool] = useState<Selection>(new Set(["orbit"]));
  const [selected, setSelected] = useState(true);
  return (
    // Display-only stage atmosphere (identity v2): a soft radial lift behind the garment; the engine owns the real stage.
    <div className="relative flex h-full items-center justify-center bg-[radial-gradient(ellipse_70%_60%_at_50%_45%,var(--a-viewport-lift),var(--a-viewport))]">
      <button
        type="button"
        onClick={() => setSelected((s) => !s)}
        className="rounded-(--ui-r-surface) px-6 py-4 text-ui-sm text-ink-3 outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus"
      >
        {selected
          ? "Sleeve, left selected — click to clear the selection"
          : "Click to select the left sleeve"}
      </button>

      <div className="absolute top-4 left-1/2 -translate-x-1/2">
        <ContextualToolbar
          aria-label="Sleeve, left"
          isOpen={selected}
          contextKey="sleeve-l"
        >
          <Button variant="contextual" size="sm" icon={<Icon name="fabric" />}>
            Material
          </Button>
          <Button variant="contextual" size="sm" icon={<Icon name="color" />}>
            Colour
          </Button>
          <ToolbarSeparator />
          <IconButton
            label="Hide part"
            icon={<Icon name="hidden" />}
            size="sm"
            tooltipPlacement="bottom"
          />
          <IconButton
            label="Frame selection"
            shortcut="f"
            icon={<Icon name="frame" />}
            size="sm"
            tooltipPlacement="bottom"
          />
          <IconButton
            label="Pin a note here"
            shortcut="n"
            icon={<Icon name="pin" />}
            size="sm"
            tooltipPlacement="bottom"
          />
        </ContextualToolbar>
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
        <FloatingToolbar aria-label="Tools">
          <ToggleButtonGroup
            aria-label="Tool"
            variant="rail"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={tool}
            onSelectionChange={setTool}
          >
            <ToggleButton
              id="orbit"
              size="md"
              iconOnly
              label="Orbit"
              shortcut="o"
              icon={<Icon name="orbit" />}
            />
            <ToggleButton
              id="pan"
              size="md"
              iconOnly
              label="Pan"
              shortcut="h"
              icon={<Icon name="pan" />}
            />
            <ToggleButton
              id="note"
              size="md"
              iconOnly
              label="Annotate"
              shortcut="n"
              icon={<Icon name="annotate" />}
            />
          </ToggleButtonGroup>
          <ToolbarSeparator />
          <IconButton
            label="Compare versions"
            shortcut="c"
            icon={<Icon name="compare" />}
            size="md"
          />
          <IconButton
            label="Undo"
            shortcut="mod+z"
            icon={<Icon name="undo" />}
            size="md"
          />
          <IconButton
            label="Redo"
            shortcut="mod+shift+z"
            icon={<Icon name="redo" />}
            size="md"
          />
        </FloatingToolbar>
      </div>
    </div>
  );
}

export function WorkspaceSection() {
  return (
    <Section
      id="workspace"
      title="Studio composition"
      note="Desktop and tablet: viewport first, a floating tool bar, a contextual bar for the selection, a soft inspector with material tiles. Phones use the pattern under Phones; here the composition scrolls sideways instead of squeezing."
    >
      <div className="relative overflow-x-auto overscroll-x-contain">
        <Surface kind="atelier" className="min-w-[960px]">
          <div className="flex h-12 items-center gap-3 bg-surface px-4">
            <span className="text-ui-md font-medium text-ink">
              Linen chore coat
            </span>
            <StatusTag status="draft" />
            <span className="flex-1" />
            <AvatarStack
              label="In this project now"
              presence
              users={[
                { id: "u-nodira", name: "Nodira Karimova" },
                { id: "u-timur", name: "Timur Aliev" },
              ]}
              size="sm"
            />
            <Button size="sm" variant="secondary">
              Request review
            </Button>
            <Button size="sm" variant="primary">
              Save version
            </Button>
          </div>
          <div className="flex h-[700px]">
            <Group orientation="horizontal" className="min-w-0 flex-1">
              <Panel defaultSize="70%" minSize="30%">
                <Viewport />
              </Panel>
              <ResizeHandle />
              <Panel defaultSize="30%" minSize="22%" maxSize="45%">
                <Inspector />
              </Panel>
            </Group>
          </div>
        </Surface>
      </div>
    </Section>
  );
}
