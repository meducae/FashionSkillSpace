"use client";
import { useState } from "react";
import type { Selection } from "react-aria-components";
import {
  Breadcrumb,
  Breadcrumbs,
  Disclosure,
  DisclosureGroup,
  GridList,
  GridListItem,
  LocaleSwitcher,
  Separator,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  ToggleButton,
  Tree,
  TreeItem,
  cx,
  swatchRing,
} from "@/ui";
import { Icon } from "@/icons";
import { SPECIMEN_PALETTE } from "./section-inputs";
import { Pair, Row, Section } from "./kit";

export function PartsTree() {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const vis = (id: string, label: string) => (
    <ToggleButton
      size="xs"
      appearance="plain"
      iconOnly
      label={hidden.has(id) ? `Show ${label}` : `Hide ${label}`}
      isSelected={!hidden.has(id)}
      onChange={() => toggle(id)}
      icon={<Icon name={hidden.has(id) ? "hidden" : "visible"} />}
    />
  );
  return (
    <Tree aria-label="Parts" selectionMode="single" defaultExpandedKeys={["coat", "body"]} defaultSelectedKeys={["sleeve-l"]}>
      <TreeItem id="coat" title="Linen chore coat" meta="14">
        <TreeItem id="body" title="Body" meta="6">
          <TreeItem id="front" title="Front panels" actions={vis("front", "front panels")} />
          <TreeItem id="back" title="Back panel" actions={vis("back", "back panel")} />
          <TreeItem id="collar" title="Collar" actions={vis("collar", "collar")} />
        </TreeItem>
        <TreeItem id="sleeves" title="Sleeves" meta="2">
          <TreeItem id="sleeve-l" title="Sleeve, left" />
          <TreeItem id="sleeve-r" title="Sleeve, right" />
        </TreeItem>
        <TreeItem id="trims" title="Trims · horn buttons" meta="6" />
      </TreeItem>
    </Tree>
  );
}

function StructureSpecimen() {
  const [selected, setSelected] = useState<Selection>(new Set(["#8e2a1e"]));
  return (
    <div>
      <Row label="tabs · segmented" className="flex-col items-stretch">
        <Tabs>
          <TabList aria-label="Inspector">
            <Tab id="design">Design</Tab>
            <Tab id="notes">Notes · 3</Tab>
            <Tab id="history">History</Tab>
          </TabList>
          <TabPanel id="design" className="pt-3 text-[13px] text-ink-2">
            Material, colour and finish for the selected part.
          </TabPanel>
          <TabPanel id="notes" className="pt-3 text-[13px] text-ink-2">
            Three open notes pinned on the garment.
          </TabPanel>
          <TabPanel id="history" className="pt-3 text-[13px] text-ink-2">
            Twelve versions on the Line.
          </TabPanel>
        </Tabs>
      </Row>
      <Row label="tabs · underline" className="flex-col items-stretch">
        <Tabs>
          <TabList aria-label="Brief sections" variant="underline">
            <Tab id="direction">Direction</Tab>
            <Tab id="deliverables">Deliverables</Tab>
            <Tab id="criteria">Criteria</Tab>
          </TabList>
          <TabPanel id="direction" className="pt-3 text-ui-md text-ink-2">
            Quiet utility; ecru and oxblood; natural fibres only.
          </TabPanel>
          <TabPanel id="deliverables" className="pt-3 text-ui-md text-ink-2">
            Three looks, one 3D piece each.
          </TabPanel>
          <TabPanel id="criteria" className="pt-3 text-ui-md text-ink-2">
            Brand fit, craft, originality.
          </TabPanel>
        </Tabs>
      </Row>
      <Row label="disclosure" className="flex-col items-stretch">
        <DisclosureGroup defaultExpandedKeys={["brief"]} className="border-t border-line">
          <Disclosure id="brief" title="Creative direction">
            <p className="m-0 px-(--ui-panel-px) pb-3 text-[13px] text-ink-2">
              Quiet utility; ecru and oxblood; natural fibres only.
            </p>
          </Disclosure>
          <Disclosure id="deliverables" title="Deliverables">
            <p className="m-0 px-(--ui-panel-px) pb-3 text-[13px] text-ink-2">Three looks, one 3D piece each, a design note per version.</p>
          </Disclosure>
        </DisclosureGroup>
      </Row>
      <Row label="breadcrumbs">
        <Breadcrumbs>
          <Breadcrumb href="/internal/design#structure">Maison Ipak</Breadcrumb>
          <Breadcrumb href="/internal/design#structure">Spring capsule brief</Breadcrumb>
          <Breadcrumb>Linen chore coat</Breadcrumb>
        </Breadcrumbs>
      </Row>
      <Row label="tree" className="flex-col items-stretch">
        <div className="max-w-80 rounded-(--ui-r-surface) bg-(color:--ui-tone-1)">
          <PartsTree />
        </div>
      </Row>
      <Row label="grid list" className="flex-col items-stretch">
        <GridList
          aria-label="Colourways"
          layout="grid"
          columns={84}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={selected}
          onSelectionChange={setSelected}
          items={SPECIMEN_PALETTE.map((p) => ({ id: p.color, ...p }))}
          className="w-full max-w-[460px]"
        >
          {(item) => (
            <GridListItem id={item.id} textValue={item.name} className="p-1">
              <span className={cx("block aspect-square w-full rounded-(--ui-r-control)", swatchRing)} style={{ background: item.color }} />
              <span className="mt-1.5 block truncate px-0.5 text-[12px] text-ink-2">{item.name}</span>
              <span className="block px-0.5 font-mono text-[10px] text-ink-3 uppercase">{item.color}</span>
            </GridListItem>
          )}
        </GridList>
      </Row>
      <Row label="separator">
        <div className="flex h-8 w-full items-center gap-3">
          <span className="text-[12px] text-ink-3">left</span>
          <Separator orientation="vertical" />
          <span className="text-[12px] text-ink-3">right</span>
          <Separator className="flex-1" />
        </div>
      </Row>
      <Row label="locale">
        <LocaleSwitcher />
      </Row>
    </div>
  );
}

export function StructureSection() {
  return (
    <Section id="structure" title="Structure" note="Tabs · Disclosure · Breadcrumbs · Tree · GridList · Separator · LocaleSwitcher">
      <Pair>
        <StructureSpecimen />
      </Pair>
    </Section>
  );
}
