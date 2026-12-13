"use client";
import { useState } from "react";
import {
  Avatar,
  AvatarStack,
  Button,
  DemoDataBadge,
  EmptyState,
  ErrorState,
  InlineAlert,
  Kbd,
  Meter,
  ProgressBar,
  Skeleton,
  SkeletonText,
  Spinner,
  StatusTag,
} from "@/ui";
import { Icon } from "@/icons";
import { Pair, Row, Section } from "./kit";

const PEOPLE = [
  { id: "u-nodira", name: "Nodira Karimova" },
  { id: "u-timur", name: "Timur Aliev" },
  { id: "u-sevara", name: "Sevara Yusupova" },
  { id: "u-aziz", name: "Aziz Rahimov" },
  { id: "u-malika", name: "Malika Tosheva" },
  { id: "u-jasur", name: "Jasur Nazarov" },
];

function RetryDemo() {
  const [retrying, setRetrying] = useState(false);
  return (
    <ErrorState
      description="The version history could not be loaded."
      details="GET /api/designs/…/versions → 503"
      isRetrying={retrying}
      onRetry={() => {
        setRetrying(true);
        window.setTimeout(() => setRetrying(false), 1200);
      }}
    />
  );
}

function FeedbackSpecimen() {
  return (
    <div>
      <Row label="status">
        <StatusTag status="draft" />
        <StatusTag status="open" />
        <StatusTag status="approved" />
        <StatusTag status="changes_requested" />
        <StatusTag status="withdrawn" />
        <StatusTag status="superseded" />
        <StatusTag tone="ai">AI proposal</StatusTag>
      </Row>
      <Row label="sample data">
        <span className="text-ui-sm text-ink-3">
          Maison Ipak · Spring capsule · <DemoDataBadge />
        </span>
        <span className="text-ui-xs text-ink-3">
          Nodira Karimova · Womenswear designer · <StatusTag status="seed" />
        </span>
      </Row>
      <Row label="progress" className="flex-col items-stretch">
        <ProgressBar label="Uploading coat.glb" value={62} className="max-w-80" />
        <Meter label="Evidence coverage" value={3} minValue={0} maxValue={5} formatOptions={{ style: "decimal" }} className="max-w-80" />
        <ProgressBar label="Optimising geometry" isIndeterminate className="max-w-80" />
      </Row>
      <Row label="spinner">
        <Spinner size={12} />
        <Spinner size={16} />
        <Spinner size={20} />
        <span className="flex items-center gap-2 text-[12px] text-ink-3">
          <Spinner size={14} /> Waiting for the model…
        </span>
      </Row>
      <Row label="skeleton" className="flex-col items-stretch">
        <div aria-busy="true" className="flex w-full max-w-80 items-start gap-3">
          <Skeleton className="size-12 shrink-0" />
          <SkeletonText lines={3} className="flex-1 pt-1 text-[13px]" />
        </div>
      </Row>
      <Row label="avatars">
        <Avatar name="Nodira Karimova" size="xs" />
        <Avatar name="Nodira Karimova" size="sm" />
        <Avatar name="Nodira Karimova" size="md" />
        <Avatar name="Nodira Karimova" size="lg" userId="u-nodira" present />
        <Avatar name="Timur Aliev" size="xl" />
        <AvatarStack label="In this project now" users={PEOPLE} max={4} presence size="md" />
        <AvatarStack label="Credits" users={PEOPLE.slice(0, 3)} size="sm" />
      </Row>
      <Row label="kbd">
        <Kbd shortcut="mod+z" variant="cap" />
        <Kbd shortcut="mod+shift+z" variant="cap" />
        <Kbd shortcut="f" variant="cap" />
        <Kbd shortcut="esc" variant="cap" />
      </Row>
      <Row label="inline alert" className="flex-col items-stretch">
        <InlineAlert tone="info" title="Visual review — not a manufacturing or fit validation.">
          AI critique covers colour, composition and brief alignment only.
        </InlineAlert>
        <InlineAlert tone="warning" title="2 parts have no fabric assigned." />
        <InlineAlert tone="danger" title="Version chain broken at v7." action={<Button size="xs" variant="secondary">Inspect</Button>}>
          The stored hash does not match its parent.
        </InlineAlert>
        <InlineAlert tone="success" title="Approved by the art director." />
      </Row>
      <Row label="empty · error" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-(--ui-r-surface) bg-(color:--ui-tone-1)">
          <EmptyState
            icon={<Icon name="alternative" size={20} />}
            title="No alternatives yet"
            description="Fork the current version to explore a colourway or fabrication without touching the Line."
            action={<Button size="sm">New alternative</Button>}
          />
        </div>
        <div className="rounded-(--ui-r-surface) bg-(color:--ui-tone-1)">
          <RetryDemo />
        </div>
      </Row>
    </div>
  );
}

export function FeedbackSection() {
  return (
    <Section id="feedback" title="Feedback" note="Real values only: progress reflects system data; spinners only when the duration is unknown.">
      <Pair>
        <FeedbackSpecimen />
      </Pair>
    </Section>
  );
}
