"use client";
import { Toaster } from "@/ui";
import { ActionsSection } from "./section-actions";
import { FeedbackSection } from "./section-feedback";
import { InputsSection } from "./section-inputs";
import { OverlaysSection } from "./section-overlays";
import { StructureSection } from "./section-structure";
import { TokensSection } from "./section-tokens";
import { WorkspaceSection } from "./section-workspace";

const NAV = [
  ["tokens", "Tokens"],
  ["workspace", "Workspace"],
  ["actions", "Actions"],
  ["inputs", "Inputs"],
  ["overlays", "Overlays"],
  ["structure", "Structure"],
  ["feedback", "Feedback"],
] as const;

export function DesignGuide({ title, lede }: { title: string; lede: string }) {
  return (
    <main className="min-h-dvh bg-bg font-text text-ink">
      <header className="border-b border-line px-10 pt-14 pb-8">
        <p className="m-0 mb-3 font-mono text-label text-ink-3 uppercase">/internal/design</p>
        <h1 className="m-0 font-display text-display-lg font-normal">{title}</h1>
        <p className="m-0 mt-5 max-w-[64ch] text-body-md text-ink-2">{lede}</p>
      </header>
      <nav
        aria-label="Sections"
        className="sticky top-0 z-20 flex h-11 items-center gap-5 border-b border-line bg-bg/95 px-10 text-ui-md"
      >
        {NAV.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="text-ink-2 no-underline hover:text-ink">
            {label}
          </a>
        ))}
      </nav>
      <TokensSection />
      <WorkspaceSection />
      <ActionsSection />
      <InputsSection />
      <OverlaysSection />
      <StructureSection />
      <FeedbackSection />
      <Toaster />
    </main>
  );
}
