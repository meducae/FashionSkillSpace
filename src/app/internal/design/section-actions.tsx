"use client";
import { useState } from "react";
import {
  Button,
  IconButton,
  Kbd,
  Link,
  ToggleButton,
  ToggleButtonGroup,
  FloatingToolbar,
  ToolbarSeparator,
  Tooltip,
  TooltipTrigger,
  buttonStyles,
  cx,
  type ButtonVariant,
} from "@/ui";
import { Icon } from "@/icons";
import { FOCUS_RING, Pair, Row, Section, forced } from "./kit";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "tertiary", "danger", "danger-strong", "contextual", "link"];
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
      Save version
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
            {v === "link" ? "View brief" : v === "danger-strong" ? "Confirm delete" : v.charAt(0).toUpperCase() + v.slice(1)}
          </Button>
        ))}
      </Row>
      {STATES.map((s) => (
        <Row key={s} label={s === "none" ? "rest" : s}>
          {VARIANTS.slice(0, 6).map((v) =>
            s === "disabled" ? (
              // Real disabled buttons, so assistive tech (and axe) know they are disabled.
              <Button key={v} variant={v} size="sm" isDisabled>
                {v}
              </Button>
            ) : (
              <span
                key={v}
                {...forced(s)}
                className={buttonStyles({ variant: v, size: "sm", className: cx(s === "focus" && FOCUS_RING) })}
              >
                {v}
              </span>
            ),
          )}
        </Row>
      ))}
      <Row label="sizes">
        {(["xs", "sm", "md", "lg"] as const).map((size) => (
          <Button key={size} size={size} variant="secondary" icon={<Icon name="plus" />}>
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
        <Button variant="secondary" icon={<Icon name="approve" />}>
          Approve
        </Button>
        <Button variant="quiet" iconEnd={<Icon name="chevron-down" />}>
          Line · <span className="font-mono">V12</span>
        </Button>
      </Row>
      <Row label="icon buttons">
        <IconButton label="Search" icon={<Icon name="search" />} shortcut="mod+k" />
        <IconButton label="Add note" icon={<Icon name="note" />} shortcut="n" variant="secondary" />
        <IconButton label="More actions" icon={<Icon name="more" />} />
        <IconButton label="Delete" icon={<Icon name="trash" />} variant="danger" isDisabled />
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
        <ToggleButton defaultSelected icon={<Icon name="grid" />} label="Grid" />
      </Row>
      <Row label="tool rail">
        <FloatingToolbar aria-label="Tools" glass={false}>
          <ToggleButtonGroup
            aria-label="Tool"
            variant="rail"
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={tool}
            onSelectionChange={setTool}
          >
            <ToggleButton id="orbit" iconOnly label="Orbit" shortcut="o" icon={<Icon name="orbit" />} />
            <ToggleButton id="pan" iconOnly label="Pan" shortcut="h" icon={<Icon name="pan" />} />
            <ToggleButton id="note" iconOnly label="Annotate" shortcut="n" icon={<Icon name="annotate" />} />
          </ToggleButtonGroup>
          <ToolbarSeparator />
          <IconButton label="Frame selection" icon={<Icon name="frame" />} shortcut="f" />
          <IconButton label="Undo" icon={<Icon name="undo" />} shortcut="mod+z" />
          <IconButton label="Redo" icon={<Icon name="redo" />} shortcut="mod+shift+z" />
        </FloatingToolbar>
      </Row>
      <Row label="links">
        <p className="m-0 text-[14px] text-ink-2">
          Read the <Link href="/internal/design#structure">brief requirements</Link> before you save a version.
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
          <Tooltip shortcut="mod+s">Save version</Tooltip>
        </TooltipTrigger>
        <Kbd shortcut="mod+shift+z" variant="cap" />
        <Kbd shortcut="alt+arrowup" variant="cap" />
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
