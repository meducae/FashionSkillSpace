"use client";
/**
 * Phones (UX v3, D-022): the mobile primitives in context. Two phone frames (a transformed box, so the fixed
 * BottomNav and the in-frame BottomSheet stay inside it), then the primitives on both surfaces.
 */
import { useState } from "react";
import { Icon } from "@/icons";
import {
  ActionBar,
  BottomNav,
  BottomNavItem,
  BottomSheet,
  Button,
  CreateMenu,
  Stepper,
  Surface,
  SwatchRail,
  TextField,
  type CreateMenuItem,
  type SwatchItem,
} from "@/ui";
import { Pair, Row, Section } from "./kit";
import { SPECIMEN_PALETTE } from "./section-inputs";
import { TWILL_SRC } from "./section-workspace";

const COLOURS: SwatchItem[] = SPECIMEN_PALETTE.map((p) => ({ id: p.color, name: p.name, color: p.color }));

function fabrics(tint: string): SwatchItem[] {
  return [
    { id: "linen", name: "Washed linen", meta: "Linen · 210 g/m²", src: TWILL_SRC, tint },
    { id: "herringbone", name: "Wool-blend herringbone", meta: "Wool blend · 280 g/m²", src: TWILL_SRC, tint },
    { id: "coating", name: "Brushed coating wool", meta: "Wool · 420 g/m²", color: "#5b5a55" },
    { id: "silk", name: "Silk crêpe", meta: "Silk · 90 g/m²", color: "#8e2a1e" },
    { id: "denim", name: "Light indigo denim", meta: "Cotton · 12 oz", color: "#2f3e55" },
    { id: "stretch", name: "Two-way stretch polyester", meta: "Polyester · 190 g/m²", color: "#c9b8a6" },
  ];
}

const PARTS = [
  { id: "body", name: "Body" },
  { id: "collar", name: "Collar" },
  { id: "buttons", name: "Buttons" },
] as const;
type PartId = (typeof PARTS)[number]["id"];

const CREATE_ITEMS: CreateMenuItem[] = [
  {
    id: "garment",
    label: "Garment",
    description: "Pick a pattern, then its fabrics and colours",
    icon: <Icon name="garment" size={20} />,
    href: "/internal/design#mobile",
  },
  {
    id: "project",
    label: "Project",
    description: "A shared space for a collection",
    icon: <Icon name="layers" size={20} />,
  },
  {
    id: "brief",
    label: "Brief",
    description: "Ask designers for a piece (houses)",
    icon: <Icon name="brief" size={20} />,
  },
];

/** A flat shirt; each part is tappable, like a part on the 3D canvas. */
function Garment({
  colours,
  selected,
  onSelect,
}: {
  colours: Record<PartId, string>;
  selected: PartId | null;
  onSelect: (part: PartId) => void;
}) {
  const ring = (part: PartId) => (selected === part ? "var(--a-selection)" : "transparent");
  return (
    <svg viewBox="0 0 200 220" className="h-full max-h-[260px] w-auto" aria-hidden>
      <path
        d="M60 20 L30 40 L10 95 L38 105 L50 75 L50 205 L150 205 L150 75 L162 105 L190 95 L170 40 L140 20 Z"
        fill={colours.body}
        stroke={ring("body")}
        strokeWidth="3"
        onClick={() => onSelect("body")}
      />
      <path
        d="M60 20 L100 48 L140 20 L128 14 L100 32 L72 14 Z"
        fill={colours.collar}
        stroke={ring("collar")}
        strokeWidth="3"
        onClick={() => onSelect("collar")}
      />
      <g onClick={() => onSelect("buttons")} stroke={ring("buttons")} strokeWidth="2">
        {[80, 110, 140, 170].map((y) => (
          <circle key={y} cx="100" cy={y} r="5" fill={colours.buttons} />
        ))}
      </g>
    </svg>
  );
}

/** The mobile studio pattern: full-bleed stage, part chips, a floating bar, and a two-snap sheet in the frame. */
function PhoneStudio() {
  const [part, setPart] = useState<PartId | null>(null);
  const [snap, setSnap] = useState(0);
  const [covered, setCovered] = useState(0);
  const [colours, setColours] = useState<Record<PartId, string>>({ body: "#efe9dd", collar: "#efe9dd", buttons: "#1d1b19" });
  const [fabric, setFabric] = useState<Record<PartId, string>>({ body: "linen", collar: "linen", buttons: "silk" });
  const open = (p: PartId) => {
    if (part === null) setSnap(0);
    setPart(p);
  };
  const name = PARTS.find((p) => p.id === part)?.name ?? "";
  return (
    <Surface
      kind="atelier"
      data-testid="phone-studio"
      className="relative h-[720px] w-[360px] max-w-full shrink-0 overflow-hidden rounded-(--ui-r-composer) ring-1 ring-(color:--ui-tone-3) [transform:translateZ(0)]"
    >
      <div
        className="absolute inset-x-0 top-0 flex flex-col bg-[radial-gradient(ellipse_70%_60%_at_50%_45%,var(--a-viewport-lift),var(--a-viewport))] transition-[bottom] duration-(--a-dur-3) ease-atelier-out"
        style={{ bottom: covered }}
      >
        <div className="flex items-center gap-2 px-3 pt-3">
          <p className="m-0 min-w-0 flex-1 truncate text-ui-md font-medium text-ink">Linen chore coat</p>
          <span className="text-ui-sm text-ink-3">Saved</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-3 pt-2 [scrollbar-width:none]">
          {PARTS.map((p) => (
            <Button key={p.id} size="sm" variant={part === p.id ? "primary" : "secondary"} onPress={() => open(p.id)}>
              {p.name}
            </Button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center p-4">
          <Garment colours={colours} selected={part} onSelect={open} />
        </div>
      </div>
      {part === null ? (
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-pill bg-(color:--ui-overlay-bg) p-1.5 shadow-[var(--ui-shadow-float)]">
          <Button variant="secondary" icon={<Icon name="color" size={16} />} className="flex-1" onPress={() => open("body")}>
            Colour & fabric
          </Button>
          <Button variant="primary" icon={<Icon name="save" size={16} />}>
            Save
          </Button>
        </div>
      ) : null}
      <BottomSheet
        portal={false}
        safeArea={false}
        isOpen={part !== null}
        onOpenChange={(o) => {
          if (!o) setPart(null);
        }}
        snapPoints={[0.38, 0.88]}
        snap={snap}
        onSnapChange={setSnap}
        modalFromSnap={1}
        title={name}
        description="Fabric and colour for this part"
        onHeightChange={setCovered}
      >
        {part ? (
          <div className="flex flex-col gap-5">
            <SwatchRail
              label="Colour"
              size="sm"
              items={COLOURS}
              selectedKey={colours[part]}
              onSelectionChange={(c) => setColours((prev) => ({ ...prev, [part]: c }))}
            />
            <SwatchRail
              label="Fabric"
              showNames
              nameLines={3}
              items={fabrics(colours[part])}
              selectedKey={fabric[part]}
              onSelectionChange={(f) => setFabric((prev) => ({ ...prev, [part]: f }))}
            />
            <p className="m-0 text-ui-sm text-ink-3">
              Drag the handle up for more. Above the first snap the sheet is modal; at the first snap the garment above
              stays tappable.
            </p>
            <div className="flex flex-col gap-2 pb-2">
              {["Finish", "Sheen", "Pattern scale"].map((label) => (
                <div key={label} className="flex h-11 items-center justify-between rounded-(--ui-r-control) bg-(color:--ui-tone-1) px-3 text-ui-md text-ink-2">
                  {label}
                  <span className="text-ink-3">Desktop</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </Surface>
  );
}

/** A staged flow on a phone: stepper, a field, sticky actions above the bottom nav with the Create action. */
function PhoneFlow() {
  const [step, setStep] = useState("style");
  const [last, setLast] = useState<string | null>(null);
  return (
    <Surface
      kind="editorial"
      data-testid="phone-flow"
      className="relative h-[720px] w-[360px] max-w-full shrink-0 overflow-hidden rounded-(--ui-r-composer) ring-1 ring-(color:--ui-tone-3) [transform:translateZ(0)]"
    >
      <div className="absolute inset-0 overflow-y-auto">
        <div className="flex flex-col gap-5 px-(--a-page-margin) pt-4 pb-6">
          <Stepper
            aria-label="Create a garment"
            steps={[
              { id: "garment", label: "Garment" },
              { id: "style", label: "Style" },
              { id: "save", label: "Save" },
            ]}
            current={step}
            onStepChange={setStep}
            isStepReachable={() => true}
          />
          <h3 className="m-0 font-display text-display-xs font-semibold text-ink">Style the shirt</h3>
          <p className="m-0 text-body-md text-ink-2">
            Built on an ATELIER 3D pattern: your fabrics and colours applied. Tap a part to style it.
          </p>
          <SwatchRail label="Colour" size="sm" items={COLOURS} defaultSelectedKey="#8e2a1e" />
          <TextField label="Piece name" defaultValue="Linen chore coat" />
          <div className="h-[280px] rounded-(--ui-r-media) bg-(color:--ui-tone-1)" />
          {last ? <p className="m-0 text-ui-sm text-ink-3">Create → {last} (ran after the menu closed)</p> : null}
        </div>
        <ActionBar>
          <Button variant="secondary" onPress={() => setStep("garment")}>
            Back
          </Button>
          <Button variant="primary" onPress={() => setStep("save")}>
            Next: Save
          </Button>
        </ActionBar>
        <div aria-hidden className="h-(--ui-bottom-nav-h)" />
      </div>
      <BottomNav aria-label="Main (specimen)" hideFrom={false} autoHide="landscape">
        <BottomNavItem href="/internal/design#mobile" icon={<Icon name="search" size={24} />} isCurrent>
          Discover
        </BottomNavItem>
        <BottomNavItem href="/internal/design#mobile" icon={<Icon name="layers" size={24} />}>
          Projects
        </BottomNavItem>
        <CreateMenu appearance="bottom-nav" items={CREATE_ITEMS} onAction={setLast} />
        <BottomNavItem href="/internal/design#mobile" icon={<Icon name="user" size={24} />}>
          Profile
        </BottomNavItem>
      </BottomNav>
    </Surface>
  );
}

export function MobileSection() {
  const [step, setStep] = useState("style");
  const [colour, setColour] = useState("#8e2a1e");
  const [fabric, setFabric] = useState("linen");
  const steps = [
    { id: "garment", label: "Garment" },
    { id: "style", label: "Style" },
    { id: "save", label: "Save" },
  ];
  return (
    <Section
      id="mobile"
      title="Phones"
      note="BottomSheet · BottomNav · CreateMenu · SwatchRail · Stepper · ActionBar. Touch screens get 44 px controls and 16 px inputs."
    >
      <div className="flex flex-wrap justify-center gap-8 border-t border-line px-4 py-10 sm:px-10">
        <PhoneStudio />
        <PhoneFlow />
      </div>
      <Pair>
        <Row label="create menu" className="items-start">
          <CreateMenu items={CREATE_ITEMS} />
        </Row>
        <Row label="stepper" className="flex-col items-stretch gap-4">
          <Stepper aria-label="Create a garment" steps={steps} current={step} onStepChange={setStep} />
          <div className="w-[300px] max-w-full">
            <Stepper aria-label="Create a garment (narrow)" steps={steps} current={step} onStepChange={setStep} />
          </div>
        </Row>
        <Row label="swatch rail" className="flex-col items-stretch gap-4">
          <div className="w-full max-w-[420px]">
            <SwatchRail label="Colour" size="sm" items={COLOURS} selectedKey={colour} onSelectionChange={setColour} />
          </div>
          <div className="w-full max-w-[420px]">
            <SwatchRail
              label="Fabric"
              showNames
              nameLines={3}
              items={fabrics(colour)}
              selectedKey={fabric}
              onSelectionChange={setFabric}
            />
          </div>
        </Row>
      </Pair>
    </Section>
  );
}
