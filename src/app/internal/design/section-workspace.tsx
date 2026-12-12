"use client";
import { useState } from "react";
import { Group, Panel } from "react-resizable-panels";
import {
  AvatarStack,
  Button,
  ColorSwatchButton,
  IconButton,
  NumberField,
  PanelHeader,
  PanelSection,
  PropertyList,
  PropertyRow,
  ResizeHandle,
  Select,
  SelectItem,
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
  Toolbar,
  ToolbarSeparator,
} from "@/ui";
import { Icon } from "@/icons";
import { SPECIMEN_PALETTE } from "./section-inputs";
import { PartsTree } from "./section-structure";
import { Section } from "./kit";

const TWO_DP = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

const FABRICS = [
  { id: "linen", name: "Washed linen" },
  { id: "wool", name: "Wool gabardine" },
  { id: "silk", name: "Silk crêpe de Chine" },
];

function Inspector() {
  const [colour, setColour] = useState("#8e2a1e");
  const [rough, setRough] = useState(0.62);
  const [scale, setScale] = useState(1);
  return (
    <div className="flex h-full flex-col bg-surface">
      <PanelHeader
        title="Sleeve, left"
        meta="v12"
        actions={<IconButton label="More actions" icon={<Icon name="more" />} size="xs" />}
      />
      <Tabs className="min-h-0 flex-1">
        <TabList aria-label="Inspector" className="px-(--ui-panel-px)">
          <Tab id="design">Design</Tab>
          <Tab id="notes">Notes</Tab>
          <Tab id="history">History</Tab>
        </TabList>
        <TabPanel id="design" className="overflow-y-auto">
          <PanelSection title="Material" actions={<IconButton label="Reset material" icon={<Icon name="restore" />} size="xs" />}>
            <Select aria-label="Fabric" labelPosition="side" label="Fabric" size="sm" items={FABRICS} defaultSelectedKey="linen">
              {(f) => <SelectItem id={f.id}>{f.name}</SelectItem>}
            </Select>
            <ColorSwatchButton label="Colour" labelPosition="side" size="sm" value={colour} onChange={setColour} palette={SPECIMEN_PALETTE} />
            <Slider label="Roughness" labelPosition="side" value={rough} onChange={setRough} minValue={0} maxValue={1} step={0.01} formatOptions={TWO_DP} valueField />
            <Slider label="Sheen" labelPosition="side" defaultValue={0.2} minValue={0} maxValue={1} step={0.01} formatOptions={TWO_DP} valueField />
            <NumberField
              label="Pattern scale"
              labelPosition="side"
              size="sm"
              value={scale}
              onChange={setScale}
              minValue={0.05}
              maxValue={20}
              step={0.05}
              formatOptions={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
            />
            <Switch defaultSelected labelFirst className="mt-1">
              Show seams
            </Switch>
          </PanelSection>
          <PanelSection title="Part">
            <PropertyList>
              <PropertyRow label="Triangles" value="12 430" />
              <PropertyRow label="UV set" value="UV0 · non-overlapping" />
              <PropertyRow label="State hash" value="9f2c…e81a" mono />
              <PropertyRow label="Sign-off">
                <StatusTag status="open" />
              </PropertyRow>
            </PropertyList>
          </PanelSection>
          <PanelSection title="Parts" defaultExpanded={false}>
            <PartsTree />
          </PanelSection>
        </TabPanel>
        <TabPanel id="notes" className="p-(--ui-panel-px) text-[12px] text-ink-3">
          Notes appear here.
        </TabPanel>
        <TabPanel id="history" className="p-(--ui-panel-px) text-[12px] text-ink-3">
          Versions appear here.
        </TabPanel>
      </Tabs>
    </div>
  );
}

function ToolRail() {
  const [tool, setTool] = useState<Set<string | number>>(new Set(["orbit"]));
  return (
    <Toolbar aria-label="Tools" orientation="vertical" className="h-full border-r border-line bg-surface p-1">
      <ToggleButtonGroup
        aria-label="Tool"
        variant="rail"
        orientation="vertical"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={tool}
        onSelectionChange={setTool}
      >
        <ToggleButton id="orbit" iconOnly label="Orbit" shortcut="o" tooltipPlacement="right" icon={<Icon name="orbit" />} />
        <ToggleButton id="pan" iconOnly label="Pan" shortcut="h" tooltipPlacement="right" icon={<Icon name="pan" />} />
        <ToggleButton id="note" iconOnly label="Annotate" shortcut="n" tooltipPlacement="right" icon={<Icon name="annotate" />} />
      </ToggleButtonGroup>
      <ToolbarSeparator />
      <IconButton label="Frame selection" shortcut="f" tooltipPlacement="right" icon={<Icon name="frame" />} />
    </Toolbar>
  );
}

export function WorkspaceSection() {
  return (
    <Section
      id="workspace"
      title="Workspace composition"
      note="A dense inspector on the atelier surface: tool rail, resizable panels, sections, side-labelled fields (drag labels to scrub)."
    >
      <Surface kind="atelier" className="border-t border-line">
        <div className="flex h-11 items-center gap-3 border-b border-line bg-surface px-3">
          <span className="text-[13px] font-medium text-ink">Linen chore coat</span>
          <StatusTag status="draft" />
          <span className="flex-1" />
          <AvatarStack label="In this project now" presence users={[{ id: "u-nodira", name: "Nodira Karimova" }, { id: "u-timur", name: "Timur Aliev" }]} size="sm" />
          <Button size="sm" variant="secondary">
            Request sign-off
          </Button>
          <Button size="sm" variant="primary">
            Commit version
          </Button>
        </div>
        <div className="flex h-[680px]">
          <ToolRail />
          <Group orientation="horizontal" className="min-w-0 flex-1">
            <Panel defaultSize="70%" minSize="30%">
              <div className="flex h-full items-center justify-center bg-viewport text-ui-sm text-ink-3">3D viewport (codex-engine)</div>
            </Panel>
            <ResizeHandle />
            <Panel defaultSize="30%" minSize="20%" maxSize="45%">
              <Inspector />
            </Panel>
          </Group>
        </div>
      </Surface>
    </Section>
  );
}
