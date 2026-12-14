"use client";
/**
 * Specimen board for /internal/ai: every AI component state rendered from static fixtures (no API calls),
 * on the atelier (dark) and paper surfaces. Clearly marked "Specimen — fixture data". OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import { Icon } from "@/icons";
import { Surface } from "@/ui";
import type { AiContextSummary, AiHealth, AiRunDetail } from "../api-types";
import type { AiRunDTO } from "@/contracts/domain";
import { CreativeDirectorPanel } from "../components/creative-director-panel";
import { TalentRecommendations } from "../components/talent-recommendations";
import { ProjectArchitectPlan } from "../components/project-architect-plan";
import { ChangeNoteSuggestion } from "../components/change-note-suggestion";
import { BriefChecklist } from "../components/brief-checklist";
import { ColourStorySuggestions } from "../components/colour-story";
import { GarmentProposal } from "../components/garment-proposal";
import { AiSourceProvider } from "../source";
import { fixtureSource } from "./fixture-source";
import {
  FX_PEOPLE,
  cdContext,
  cdDetail,
  cdHistory,
  checkContext,
  checkDetail,
  storyDetail,
  proposalDetail,
  storyGarment,
  storyState,
  healthFixture,
  noteDetail,
  planContext,
  planDetail,
  specimenState,
  talentContext,
  talentDetail,
} from "./fixtures";

const noop = () => undefined;

function Fixture({
  health,
  detail,
  history,
  context,
  children,
}: {
  health: AiHealth;
  detail?: AiRunDetail | null;
  history?: AiRunDTO[];
  context?: AiContextSummary | null;
  children: ReactNode;
}) {
  const source = useMemo(
    () => fixtureSource({ health, detail, history, context }),
    [health, detail, history, context],
  );
  return <AiSourceProvider source={source}>{children}</AiSourceProvider>;
}

function Frame({
  title,
  children,
  width = 320,
}: {
  title: string;
  children: ReactNode;
  width?: number;
}) {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="font-mono text-(length:--ui-fs-xs) text-ink-3">
        {title}
      </figcaption>
      <div className="border border-line bg-surface" style={{ width }}>
        {children}
      </div>
    </figure>
  );
}

export type SpecimenGroup = "cd" | "talent" | "plan" | "note" | "check" | "story" | "proposal";

export function AiSpecimens({ only = null }: { only?: SpecimenGroup | null }) {
  const show = (group: SpecimenGroup) => only === null || only === group;
  const t = useTranslations("ai.specimen");
  const states = useTranslations("ai.specimen.states");
  const available = useMemo(() => healthFixture("available"), []);
  const limited = useMemo(() => healthFixture("limited"), []);
  const fixtures = useMemo(
    () => ({
      running: cdDetail("running"),
      succeeded: cdDetail("succeeded"),
      failed: cdDetail("failed"),
      testDouble: cdDetail("testDouble"),
      talent: talentDetail(),
      planRunning: planDetail("running"),
      plan: planDetail("succeeded"),
      note: noteDetail(),
      check: checkDetail(),
      story: storyDetail(),
      proposal: proposalDetail(),
    }),
    [],
  );
  const capabilities = [
    "ai.use",
    "design.version",
    "note.create",
    "project.view",
  ] as const;
  const panel = (props: { versionId?: string | null; dirty?: boolean; compact?: boolean; embedded?: boolean }) => (
    <CreativeDirectorPanel
      layout={props.compact ? "compact" : "full"}
      embedded={props.embedded}
      projectId="specimen-project"
      designId="specimen-design"
      versionId={
        props.versionId === undefined ? "specimen-v7" : props.versionId
      }
      versionNumber={7}
      workingIsDirty={props.dirty ?? false}
      viewerCapabilities={[...capabilities]}
      selectedPartId="p1-lining"
      selectedPartName="Lining"
      onPreview={noop}
      onAccepted={noop}
      onFocusPart={noop}
    />
  );

  return (
    <div className="flex flex-col gap-8 px-6 py-6">
      <header className="flex flex-col gap-2">
        <p className="m-0 inline-flex items-center gap-2 self-start border border-warning px-2 py-1 text-(length:--ui-fs-sm) font-medium text-warning">
          <Icon name="warning" size={16} />
          {t("marker")}
        </p>
        <h1 className="m-0 font-display text-display-sm text-ink">
          {t("title")}
        </h1>
        <p className="m-0 max-w-[68ch] text-body-sm text-ink-2">{t("intro")}</p>
      </header>

      {show("cd") ? (
        <Surface kind="atelier" className="flex flex-col gap-4 bg-bg p-6">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">
            {t("atelier")} · Creative Director
          </h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")}>
              <Fixture health={available} history={[]} context={cdContext}>
                {panel({ dirty: true })}
              </Fixture>
            </Frame>
            <Frame title={states("running")}>
              <Fixture
                health={available}
                detail={fixtures.running}
                history={[fixtures.running.run]}
                context={cdContext}
              >
                {panel({})}
              </Fixture>
            </Frame>
            <Frame title={states("succeeded")}>
              <Fixture
                health={available}
                detail={fixtures.succeeded}
                history={cdHistory}
                context={cdContext}
              >
                {panel({})}
              </Fixture>
            </Frame>
            <Frame title={states("compact")} width={390}>
              <Fixture
                health={available}
                detail={fixtures.succeeded}
                history={cdHistory}
                context={cdContext}
              >
                {panel({ compact: true })}
              </Fixture>
            </Frame>
            <Frame title={states("embedded")} width={390}>
              <div className="px-7 pt-4">
                <Fixture
                  health={available}
                  detail={fixtures.succeeded}
                  history={cdHistory}
                  context={cdContext}
                >
                  {panel({ compact: true, embedded: true })}
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("failed")}>
              <Fixture
                health={available}
                detail={fixtures.failed}
                history={[fixtures.failed.run]}
                context={cdContext}
              >
                {panel({})}
              </Fixture>
            </Frame>
            <Frame title={states("unavailable")}>
              <Fixture health={limited} history={[]} context={cdContext}>
                {panel({})}
              </Fixture>
            </Frame>
            <Frame title={states("testDouble")}>
              <Fixture
                health={available}
                detail={fixtures.testDouble}
                history={[fixtures.testDouble.run]}
                context={cdContext}
              >
                {panel({})}
              </Fixture>
            </Frame>
            <Frame title="versionId = null">
              <Fixture health={available} history={[]}>
                {panel({ versionId: null })}
              </Fixture>
            </Frame>
          </div>
        </Surface>
      ) : null}

      {show("talent") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">
            {t("editorial")} · Talent Intelligence
          </h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")} width={720}>
              <div className="p-6">
                <Fixture
                  health={available}
                  history={[]}
                  context={talentContext}
                >
                  <TalentRecommendations
                    briefId="specimen-brief"
                    candidateIds={FX_PEOPLE.candidates.map((c) => c.id)}
                    shortlistedIds={new Set()}
                    onShortlist={noop}
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("succeeded")} width={720}>
              <div className="p-6">
                <Fixture
                  health={available}
                  detail={fixtures.talent}
                  context={talentContext}
                >
                  <TalentRecommendations
                    briefId="specimen-brief"
                    candidateIds={FX_PEOPLE.candidates.map((c) => c.id)}
                    shortlistedIds={new Set(["specimen-c2"])}
                    onShortlist={noop}
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("unavailable")} width={720}>
              <div className="p-6">
                <Fixture health={limited} history={[]}>
                  <TalentRecommendations
                    briefId="specimen-brief"
                    candidateIds={["specimen-c1"]}
                    shortlistedIds={new Set()}
                    onShortlist={noop}
                  />
                </Fixture>
              </div>
            </Frame>
          </div>
        </section>
      ) : null}

      {show("plan") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">
            {t("editorial")} · Project Architect
          </h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")} width={560}>
              <div className="p-6">
                <Fixture health={available} history={[]} context={planContext}>
                  <ProjectArchitectPlan
                    briefId="specimen-brief"
                    onApprove={noop}
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("running")} width={560}>
              <div className="p-6">
                <Fixture
                  health={available}
                  detail={fixtures.planRunning}
                  context={planContext}
                >
                  <ProjectArchitectPlan
                    briefId="specimen-brief"
                    onApprove={noop}
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("succeeded")} width={880}>
              <div className="p-6">
                <Fixture
                  health={available}
                  detail={fixtures.plan}
                  context={planContext}
                >
                  <ProjectArchitectPlan
                    briefId="specimen-brief"
                    onApprove={noop}
                  />
                </Fixture>
              </div>
            </Frame>
          </div>
        </section>
      ) : null}

      {show("note") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">
            {t("atelier")} · Change note (save dialog)
          </h2>
          <Surface
            kind="atelier"
            className="flex flex-wrap items-start gap-6 bg-bg p-6"
          >
            <Frame title={states("idle")} width={420}>
              <div className="p-4">
                <Fixture health={available}>
                  <ChangeNoteSuggestion
                    designId="specimen-design"
                    baseVersionId="specimen-v7"
                    state={specimenState}
                    onUse={noop}
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("succeeded")} width={420}>
              <div className="p-4">
                <Fixture health={available} detail={fixtures.note}>
                  <ChangeNoteSuggestion
                    designId="specimen-design"
                    baseVersionId="specimen-v7"
                    state={specimenState}
                    onUse={noop}
                    initialRunId="specimen-note-run"
                  />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("unavailable")} width={420}>
              <div className="p-4">
                <Fixture health={limited}>
                  <ChangeNoteSuggestion
                    designId="specimen-design"
                    baseVersionId="specimen-v7"
                    state={specimenState}
                    onUse={noop}
                  />
                </Fixture>
              </div>
            </Frame>
          </Surface>
        </section>
      ) : null}
      {show("check") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">
            {t("editorial")} · Brief check
          </h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")} width={560}>
              <div className="p-6">
                <Fixture health={available} history={[]} context={checkContext}>
                  <BriefChecklist projectId="specimen-project" hideTitle />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("checked")} width={640}>
              <div className="p-6">
                <Fixture
                  health={available}
                  detail={fixtures.check}
                  context={checkContext}
                >
                  <BriefChecklist
                    projectId="specimen-project"
                    versionHref={(id) => `#${id}`}
                  />
                </Fixture>
              </div>
            </Frame>
          </div>
        </section>
      ) : null}

      {show("story") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">{t("editorial")} · Colour story (garment builder)</h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")} width={390}>
              <div className="p-4">
                <Fixture health={available} detail={fixtures.story}>
                  <ColourStorySuggestions garment={storyGarment} state={storyState} signedIn onPreview={() => undefined} onKeep={() => undefined} />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("signedOut")} width={390}>
              <div className="p-4">
                <Fixture health={available} detail={null}>
                  <ColourStorySuggestions garment={storyGarment} state={storyState} signedIn={false} onPreview={() => undefined} onKeep={() => undefined} />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("succeeded")} width={390}>
              <div className="p-4">
                <Fixture health={available} detail={fixtures.story}>
                  <ColourStorySuggestions
                    garment={storyGarment}
                    state={storyState}
                    briefId="specimen-brief"
                    signedIn
                    initialRunId="specimen-story-run"
                    onPreview={() => undefined}
                    onKeep={() => undefined}
                  />
                </Fixture>
              </div>
            </Frame>
          </div>
        </section>
      ) : null}

      {show("proposal") ? (
        <section className="flex flex-col gap-4">
          <h2 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">{t("editorial")} · Garment proposal (Create a design)</h2>
          <div className="flex flex-wrap items-start gap-6">
            <Frame title={states("idle")} width={420}>
              <div className="p-4">
                <Fixture health={available} detail={fixtures.proposal}>
                  <GarmentProposal signedIn onPreview={() => undefined} onKeep={() => undefined} onDiscard={() => undefined} />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("signedOut")} width={420}>
              <div className="p-4">
                <Fixture health={available} detail={null}>
                  <GarmentProposal signedIn={false} onPreview={() => undefined} onKeep={() => undefined} onDiscard={() => undefined} />
                </Fixture>
              </div>
            </Frame>
            <Frame title={states("succeeded")} width={420}>
              <div className="p-4">
                <Fixture health={available} detail={fixtures.proposal}>
                  <GarmentProposal signedIn initialRunId="specimen-proposal-run" onPreview={() => undefined} onKeep={() => undefined} onDiscard={() => undefined} />
                </Fixture>
              </div>
            </Frame>
          </div>
        </section>
      ) : null}
    </div>
  );
}
