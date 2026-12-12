"use client";
import { useState } from "react";
import {
  Button,
  IconButton,
  Kbd,
  Link,
  ToggleButton,
  ToggleButtonGroup,
  Toolbar,
  ToolbarSeparator,
  Tooltip,
  TooltipTrigger,
  buttonStyles,
  cx,
  type ButtonVariant,
} from "@/ui";
import { Glyph } from "@/ui/glyphs";
import { FOCUS_RING, Pair, Row, Section, forced } from "./kit";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "quiet", "danger", "link"];
const STATES = ["none", "hovered", "pressed", "focus", "disabled"] as const;

function PendingDemo() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="primary"
      isPending={pending}
      onPress={() => {
        setPending(true);
        window.setTimeout(() => setPending(false), 1600);
      }}
    >
      Commit version
    </Button>
  );
}

function ActionsSpecimen() {
  const [tool, setTool] = useState<Set<string | number>>(new Set(["orbit"]));
  const [view, setView] = useState<Set<string | number>>(new Set(["3d"]));
  return (
    <div>
      <Row label="variants">
        {VARIANTS.map((v) => (
          <Button key={v} variant={v}>
            {v === "link" ? "View brief" : v.charAt(0).toUpperCase() + v.slice(1)}
          </Button>
        ))}
      </Row>
      {STATES.map((s) => (
        <Row key={s} label={s === "none" ? "rest" : s}>
          {VARIANTS.slice(0, 4).map((v) => (
            <span
              key={v}
              {...forced(s)}
              className={buttonStyles({ variant: v, size: "sm", className: cx(s === "focus" && FOCUS_RING) })}
            >
              {v}
            </span>
          ))}
        </Row>
      ))}
      <Row label="sizes">
        {(["xs", "sm", "md", "lg"] as const).map((size) => (
          <Button key={size} size={size} variant="secondary" icon={<Glyph name="plus" />}>
            Size {size}
          </Button>
        ))}
      </Row>
      <Row label="pending">
        <PendingDemo />
        <Button variant="secondary" isPending>
          Saving
        </Button>
      </Row>
      <Row label="icon slots">
        <Button variant="secondary" icon={<Glyph name="check" />}>
          Approve
        </Button>
        <Button variant="quiet" iconEnd={<Glyph name="chevron-down" />}>
          Line · v12
        </Button>
      </Row>
      <Row label="icon buttons">
        <IconButton label="Search" icon={<Glyph name="search" />} shortcut="mod+k" />
        <IconButton label="Add note" icon={<Glyph name="plus" />} shortcut="n" variant="secondary" />
        <IconButton label="More actions" icon={<Glyph name="more" />} />
        <IconButton label="Delete" icon={<Glyph name="close" />} variant="danger" isDisabled />
      </Row>
      <Row label="toggle group">
        <ToggleButtonGroup
          aria-label="View"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={view}
          onSelectionChange={setView}
        >
          <ToggleButton id="3d">3D</ToggleButton>
          <ToggleButton id="flat">Flat pattern</ToggleButton>
          <ToggleButton id="split">Compare</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButton defaultSelected icon={<Glyph name="grip" />} label="Grid" />
      </Row>
      <Row label="tool rail">
        <Toolbar aria-label="Tools" className="rounded-xs border border-line p-0.5">
          <ToggleButtonGroup
            aria-label="Tool"
            variant="rail"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={tool}
            onSelectionChange={setTool}
          >
            <ToggleButton id="orbit" iconOnly label="Orbit" shortcut="o" icon={<Glyph name="search" />} />
            <ToggleButton id="pan" iconOnly label="Pan" shortcut="h" icon={<Glyph name="grip" />} />
            <ToggleButton id="note" iconOnly label="Annotate" shortcut="n" icon={<Glyph name="plus" />} />
          </ToggleButtonGroup>
          <ToolbarSeparator />
          <IconButton label="Frame selection" icon={<Glyph name="check" />} shortcut="f" />
          <IconButton label="Undo" icon={<Glyph name="chevron-left" />} shortcut="mod+z" />
          <IconButton label="Redo" icon={<Glyph name="chevron-right" />} shortcut="mod+shift+z" />
        </Toolbar>
      </Row>
      <Row label="links">
        <p className="m-0 text-[14px] text-ink-2">
          Read the <Link href="/internal/design#structure">brief requirements</Link> before you commit.
        </p>
        <Link variant="quiet" href="/internal/design#tokens">
          Tokens
        </Link>
        <Link href="https://react-spectrum.adobe.com/react-aria/" isExternal>
          React Aria
        </Link>
      </Row>
      <Row label="tooltip + kbd">
        <TooltipTrigger>
          <Button variant="quiet">Hover me</Button>
          <Tooltip shortcut="mod+enter">Commit version</Tooltip>
        </TooltipTrigger>
        <Kbd shortcut="mod+shift+z" variant="cap" />
        <Kbd shortcut="alt+arrowup" variant="cap" />
        <span className="text-[12px] text-ink-3">
          <Kbd shortcut="mod+k" />
        </span>
      </Row>
    </div>
  );
}

export function ActionsSection() {
  return (
    <Section id="actions" title="Actions" note="Button · IconButton · ToggleButton(Group) · Toolbar · Link · Tooltip · Kbd">
      <Pair>
        <ActionsSpecimen />
      </Pair>
    </Section>
  );
}
