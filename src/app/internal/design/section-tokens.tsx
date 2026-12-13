"use client";
import { Pair, Row, Section } from "./kit";

const COLOR_GROUPS: { label: string; names: string[] }[] = [
  { label: "surfaces", names: ["bg", "surface", "surface-2", "surface-inverse", "viewport", "scrim"] },
  { label: "ink", names: ["ink", "ink-2", "ink-3", "ink-inverse"] },
  { label: "lines", names: ["line", "line-strong"] },
  { label: "accent · focus", names: ["accent", "accent-ink", "focus", "selection"] },
  { label: "status", names: ["success", "warning", "danger", "info", "ai"] },
  { label: "presence", names: ["presence-1", "presence-2", "presence-3", "presence-4", "presence-5", "presence-6"] },
];

const DENSITY = [
  ["--ui-h-xs", "control xs"],
  ["--ui-h-sm", "control sm"],
  ["--ui-h-md", "control md"],
  ["--ui-h-lg", "control lg"],
  ["--ui-row-h", "list row"],
] as const;

const TYPE = [
  ["--ui-fs-xs", "Metadata · 2 versions behind"],
  ["--ui-fs-sm", "Workspace text · Sleeve, left"],
  ["--ui-fs-md", "Control text · Roughness 0.42"],
  ["--ui-fs-lg", "Large control · Save version"],
] as const;

const MOTION = [
  ["--a-dur-1", "120 ms · hover, colour"],
  ["--a-dur-2", "180 ms · overlays, disclosure"],
  ["--a-dur-3", "280 ms · indicators, sheets"],
  ["--a-dur-4", "480 ms · larger moves"],
  ["--a-dur-5", "720 ms · editorial only"],
  ["--a-dur-6", "1200 ms · landing only"],
] as const;

function Tokens() {
  return (
    <div>
      {COLOR_GROUPS.map((g) => (
        <Row key={g.label} label={g.label} className="gap-2">
          {g.names.map((n) => (
            <div key={n} className="flex w-[92px] flex-col gap-1.5">
              <span
                className="block h-10 w-full rounded-(--ui-r-control) ring-1 ring-inset ring-ink/12"
                style={{ background: `var(--a-${n})` }}
              />
              <span className="font-mono text-[10px] leading-tight text-ink-2">{n}</span>
            </div>
          ))}
        </Row>
      ))}
      <Row label="type (density)" className="flex-col items-start gap-2">
        {TYPE.map(([v, sample]) => (
          <div key={v} className="flex items-baseline gap-3">
            <span className="w-24 font-mono text-[10px] text-ink-3">{v}</span>
            <span style={{ fontSize: `var(${v})` }}>{sample}</span>
          </div>
        ))}
      </Row>
      <Row label="heights" className="items-end gap-2">
        {DENSITY.map(([v, label]) => (
          <div key={v} className="flex flex-col items-center gap-1.5">
            <span className="block w-12 rounded-(--ui-r-control) bg-surface-2" style={{ height: `var(${v})` }} />
            <span className="font-mono text-[10px] text-ink-3">{label}</span>
          </div>
        ))}
      </Row>
      <Row label="motion" className="flex-col items-start gap-1">
        {MOTION.map(([v, label]) => (
          <div key={v} className="flex items-baseline gap-3">
            <span className="w-24 font-mono text-ui-xs text-ink-3">{v}</span>
            <span className="text-ui-sm text-ink-2">{label}</span>
          </div>
        ))}
      </Row>
    </div>
  );
}

export function TokensSection() {
  return (
    <Section
      id="tokens"
      title="Tokens"
      note="Design tokens are atelier-identity's (src/styles/tokens.css); density and component variables are src/ui/ui.css."
    >
      <Pair>
        <Tokens />
      </Pair>
    </Section>
  );
}
