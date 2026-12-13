"use client";
import { Icon } from "@/icons";
import { CreateMenu, Select, SelectItem, Toaster } from "@/ui";
import { ActionsSection } from "./section-actions";
import { FeedbackSection } from "./section-feedback";
import { GarmentSection } from "./section-garment";
import { InputsSection } from "./section-inputs";
import { MobileSection } from "./section-mobile";
import { OverlaysSection } from "./section-overlays";
import { StructureSection } from "./section-structure";
import { TokensSection } from "./section-tokens";
import { WorkspaceSection } from "./section-workspace";

const NAV = [
  ["tokens", "Tokens"],
  ["workspace", "Studio"],
  ["mobile", "Phones"],
  ["garment", "Garment"],
  ["actions", "Actions"],
  ["inputs", "Inputs"],
  ["overlays", "Overlays"],
  ["structure", "Structure"],
  ["feedback", "Feedback"],
] as const;

export function DesignGuide({ title, lede }: { title: string; lede: string }) {
  return (
    <main className="min-h-dvh bg-bg font-text text-ink">
      <header className="border-b border-line px-4 pt-14 pb-8 sm:px-10">
        <p className="m-0 mb-3 font-mono text-label text-ink-3 uppercase">/internal/design</p>
        <h1 className="m-0 font-display text-display-sm font-semibold hyphens-auto sm:text-display-lg">{title}</h1>
        <p className="m-0 mt-5 max-w-[64ch] text-body-md text-ink-2">{lede}</p>
        <RootPlaneOverlays />
      </header>
      <nav
        aria-label="Sections"
        className="sticky top-0 z-20 flex h-11 items-center gap-5 overflow-x-auto border-b border-line bg-bg/95 px-4 text-ui-md whitespace-nowrap [scrollbar-width:none] sm:px-10"
      >
        {NAV.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="text-ink-2 no-underline hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      <TokensSection />
      <WorkspaceSection />
      <MobileSection />
      <GarmentSection />
      <ActionsSection />
      <InputsSection />
      <OverlaysSection />
      <StructureSection />
      <FeedbackSection />
      <Toaster />
    </main>
  );
}

/**
 * Overlays opened on the page root (no <Surface>): they take the root plane (obsidian) as a raised dark plane,
 * never Mist (identity's ruling). Lives in the guide's header on purpose, outside every <Surface>.
 */
function RootPlaneOverlays() {
  return (
    <div data-testid="root-plane" className="mt-6 flex flex-wrap items-end gap-4">
      <CreateMenu
        items={[
          {
            id: "garment",
            label: "Garment",
            description: "Choose a garment, then its fabrics and colours",
            icon: <Icon name="garment" size={20} />,
            href: "/internal/design#mobile",
          },
          {
            id: "project",
            label: "Project",
            description: "A shared space for a collection",
            icon: <Icon name="layers" size={20} />,
          },
        ]}
      />
      <div className="w-56">
        <Select label="On the page root" defaultSelectedKey="obsidian">
          <SelectItem id="obsidian">Obsidian (root)</SelectItem>
          <SelectItem id="raised">Raised dark plane</SelectItem>
        </Select>
      </div>
    </div>
  );
}
