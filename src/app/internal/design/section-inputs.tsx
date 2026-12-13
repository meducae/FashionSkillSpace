"use client";
import { useState } from "react";
import {
  Checkbox,
  CheckboxGroup,
  ColorPicker,
  ColorSwatchButton,
  ComboBox,
  ComboBoxItem,
  ListBoxSection,
  NumberField,
  Radio,
  RadioGroup,
  SearchField,
  Select,
  SelectItem,
  Slider,
  Switch,
  TextArea,
  TextField,
} from "@/ui";
import { Pair, Row, Section } from "./kit";

/** Specimen palette (an imagined house palette; internal page only). */
export const SPECIMEN_PALETTE = [
  { color: "#1d1b19", name: "Ink" },
  { color: "#efe9dd", name: "Ecru" },
  { color: "#8e2a1e", name: "Oxblood" },
  { color: "#b98a4b", name: "Camel" },
  { color: "#4c5a3f", name: "Moss" },
  { color: "#2f3e55", name: "Ink blue" },
  { color: "#c9b8a6", name: "Stone" },
];

const FABRICS = [
  { id: "linen", name: "Washed linen", note: "100% linen · 210 g/m²" },
  { id: "wool", name: "Wool gabardine", note: "100% wool · 260 g/m²" },
  { id: "silk", name: "Silk crêpe de Chine", note: "100% silk · 90 g/m²" },
  { id: "denim", name: "Selvedge denim", note: "100% cotton · 14 oz" },
];

function InputsSpecimen() {
  const [scale, setScale] = useState(1);
  const [rough, setRough] = useState(0.62);
  const [colour, setColour] = useState("#8e2a1e");
  return (
    <div>
      <Row label="text field" className="items-start">
        <TextField label="Piece name" placeholder="e.g. Linen chore coat" className="w-60" />
        <TextField label="Handle" defaultValue="nodira" description="Shown on your Folio URL." className="w-60" />
      </Row>
      <Row label="invalid · disabled" className="items-start">
        <TextField
          label="Brief title"
          defaultValue=""
          isRequired
          isInvalid
          errorMessage="Give the brief a title."
          className="w-60"
        />
        <TextField label="House" defaultValue="Maison Ipak" isDisabled className="w-60" />
      </Row>
      <Row label="text area">
        <TextArea label="Design note" placeholder="What changed and why" className="w-full max-w-[488px]" />
      </Row>
      <Row label="number · scrub" className="items-start">
        <NumberField
          label="Pattern scale"
          value={scale}
          onChange={setScale}
          minValue={0.05}
          maxValue={20}
          step={0.05}
          formatOptions={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
          className="w-44"
        />
        <NumberField label="Hem length" defaultValue={68} minValue={20} maxValue={140} unit="cm" className="w-44" />
        <NumberField
          label="Opacity"
          defaultValue={0.8}
          minValue={0}
          maxValue={1}
          step={0.01}
          formatOptions={{ style: "percent" }}
          showSteppers={false}
          className="w-44"
        />
      </Row>
      <Row label="search">
        <SearchField className="w-72" />
      </Row>
      <Row label="select · combo" className="items-start">
        <Select label="Fabric" items={FABRICS} defaultSelectedKey="linen" className="w-60">
          {(f) => (
            <SelectItem id={f.id} description={f.note}>
              {f.name}
            </SelectItem>
          )}
        </Select>
        <ComboBox label="Assign to" placeholder="Type a name" className="w-60">
          <ListBoxSection title="Project members">
            <ComboBoxItem id="nodira">Nodira Karimova</ComboBoxItem>
            <ComboBoxItem id="timur">Timur Aliev</ComboBoxItem>
            <ComboBoxItem id="sevara">Sevara Yusupova</ComboBoxItem>
          </ListBoxSection>
          <ListBoxSection title="House">
            <ComboBoxItem id="ad">Art director</ComboBoxItem>
          </ListBoxSection>
        </ComboBox>
      </Row>
      <Row label="choices" className="items-start gap-8">
        <CheckboxGroup label="Deliverables" defaultValue={["3d", "notes"]}>
          <Checkbox value="3d">3D piece</Checkbox>
          <Checkbox value="notes">Design notes</Checkbox>
          <Checkbox value="flat">Flat pattern</Checkbox>
          <Checkbox value="x" isDisabled>
            Tech pack
          </Checkbox>
        </CheckboxGroup>
        <div className="flex flex-col gap-2.5">
          <Checkbox isIndeterminate>Select all parts</Checkbox>
          <Checkbox isInvalid>Accept IP terms</Checkbox>
          <Switch defaultSelected>Show seams</Switch>
          <Switch>Auto-rotate</Switch>
          <Switch isDisabled>Wireframe</Switch>
        </div>
        <RadioGroup label="Visibility" defaultValue="private">
          <Radio value="private">Private</Radio>
          <Radio value="brief">Brief reviewers</Radio>
          <Radio value="public">Public</Radio>
        </RadioGroup>
      </Row>
      <Row label="slider" className="flex-col items-stretch">
        <Slider label="Roughness" value={rough} onChange={setRough} minValue={0} maxValue={1} step={0.01} className="max-w-80" />
        <Slider
          label="Sheen"
          labelPosition="side"
          defaultValue={0.2}
          minValue={0}
          maxValue={1}
          step={0.01}
          valueField
          className="max-w-80"
        />
        <Slider label="Exposure" labelPosition="side" defaultValue={0} minValue={-2} maxValue={2} step={0.1} isDisabled className="max-w-80" />
      </Row>
      <Row label="colour" className="items-start gap-6">
        <ColorPicker value={colour} onChange={setColour} palette={SPECIMEN_PALETTE} />
        <div className="flex w-56 flex-col gap-3">
          <ColorSwatchButton label="Colour" value={colour} onChange={setColour} palette={SPECIMEN_PALETTE} />
          <ColorSwatchButton label="Sheen colour" labelPosition="side" size="sm" defaultValue="#efe9dd" />
          <p className="m-0 font-mono text-[11px] text-ink-3">value: {colour}</p>
        </div>
      </Row>
    </div>
  );
}

export function InputsSection() {
  return (
    <Section
      id="inputs"
      title="Inputs"
      note="Drag a NumberField label to scrub (Shift ×10, Alt ×0.1, Esc cancels). Workspace density hides steppers."
    >
      <Pair>
        <InputsSpecimen />
      </Pair>
    </Section>
  );
}
