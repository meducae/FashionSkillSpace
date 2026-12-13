import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { decodeHandle } from "@/features/folio/handle";
import { getFormatter, getNow, getTranslations } from "next-intl/server";
import { SKILLS, type SkillId } from "@/contracts/skills";
import { BriefOutcomes, CreditsMasthead } from "@/features/folio/credits-and-briefs";
import { EvidenceLedger } from "@/features/folio/evidence-ledger";
import { FolioAbout, FolioMasthead } from "@/features/folio/masthead";
import { SelectedWork } from "@/features/folio/selected-work";
import { SkillBands } from "@/features/folio/skill-bands";
import { computeStanding, creditNameIndex, evidenceForSkill } from "@/features/folio/standing";
import { getBrief, getDesignTitle, getFolio } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { RetryButton } from "@/features/shell/retry-button";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const handle = decodeHandle((await params).handle);
  if (!handle) return {};
  const [t, folio] = await Promise.all([getTranslations("folio.meta"), getFolio(handle)]);
  if (!folio.ok || !folio.data) return {};
  return {
    title: t("title", { name: folio.data.user.name }),
    description: t("description", { name: folio.data.user.name }),
  };
}

const SECTIONS = ["work", "skills", "evidence", "credits", "briefs"] as const;

export default async function FolioPage({ params, searchParams }: PageProps<"/u/[handle]">) {
  const [{ handle: rawHandle }, sp] = await Promise.all([params, searchParams]);
  const handle = decodeHandle(rawHandle);
  if (!handle) notFound();
  const rawSkill = Array.isArray(sp.skill) ? sp.skill[0] : sp.skill;
  const activeSkill = (SKILLS as readonly string[]).includes(rawSkill ?? "") ? (rawSkill as SkillId) : null;

  const [t, tw, ts, folio, viewer] = await Promise.all([
    getTranslations("folio"),
    getTranslations("folio.work"),
    getTranslations("shell.error"),
    getFolio(handle),
    getPublicViewer(),
  ]);

  if (!folio.ok) {
    return (
      <>
        <StatusPage
          title={t("error")}
          body={ts("body")}
          actions={[]}
          aside={<RetryButton label={t("retry")} />}
        />
      </>
    );
  }
  if (!folio.data) notFound();

  const data = folio.data;
  const isOwner = viewer?.handle === data.user.handle;
  const standing = computeStanding(data.evidence);
  const ledger = evidenceForSkill(data.evidence, activeSkill);
  // Name the piece each visible item judged ("Look 01 — Overshirt · V3"), not only its project (QA, UX v3). Redacted
  // items stay redacted: their version is null, so they are never looked up.
  const designIds = [...new Set(ledger.flatMap((e) => (!e.redacted && e.version ? [e.version.designId] : [])))];
  const titles = await Promise.all(designIds.map((id) => getDesignTitle(id)));
  const pieceTitles = Object.fromEntries(
    designIds.flatMap((id, i) => {
      const r = titles[i];
      return r?.ok && r.data ? [[id, r.data] as const] : [];
    }),
  );
  const people = Object.fromEntries(creditNameIndex(data));
  // "Approved by Akmal Yusupov, TOLA" — who stands behind each piece, instead of opaque evidence numbers.
  const evidenceLabels = Object.fromEntries(
    data.evidence.map((e) => {
      const who =
        e.kind === "brief_selection" && e.verifierOrg
          ? tw("selectedBy", { org: e.verifierOrg.name })
          : e.verifier
            ? e.kind === "mentor_verification"
              ? tw("verifiedBy", { name: e.verifier.name })
              : tw("approvedBy", { name: e.verifier.name })
            : e.verifierOrg
              ? e.verifierOrg.name
              : tw("privateItem");
      const label = e.verifierOrg && e.verifier && e.kind !== "brief_selection" ? tw("atOrg", { who, org: e.verifierOrg.name }) : who;
      return [e.id, label];
    }),
  );

  // Step 10 of the core workflow: approved work is evidence at once; the piece itself waits for the brief's IP terms.
  const published = new Set(data.portfolio.map((p) => p.version.id));
  const waiting = data.evidence.filter(
    (e) => e.kind === "approved_version" && !e.redacted && e.brief && e.version && !published.has(e.version.id),
  );
  const [format, requestTime, briefs] = await Promise.all([
    getFormatter(),
    getNow(),
    Promise.all([...new Set(waiting.map((e) => e.brief!.id))].map((id) => getBrief(id))),
  ]);
  const pendingByBrief = new Map(
    briefs.flatMap((r) => {
      const b = r.ok ? r.data : null;
      if (!b || b.portfolioPolicy !== "after_decision") return [];
      const decided = b.status === "closed" || (b.decisionAt !== null && new Date(b.decisionAt).getTime() <= requestTime.getTime());
      if (decided) return [];
      const date = b.decisionAt ? format.dateTime(new Date(b.decisionAt), { day: "numeric", month: "short", year: "numeric" }) : "—";
      return [[b.id, { house: b.brand.name, date }] as const];
    }),
  );
  const awaitingDecision = Object.fromEntries(
    waiting.flatMap((e) => (pendingByBrief.has(e.brief!.id) ? [[e.id, pendingByBrief.get(e.brief!.id)!] as const] : [])),
  );

  // Visitors never see an empty "Selected work" (product): it shows when there is published work, or to its owner
  // (with the empty state and how to publish). Its nav link goes with it.
  const showWork = data.portfolio.length > 0 || isOwner;
  const sections = showWork ? SECTIONS : SECTIONS.filter((s) => s !== "work");

  return (
    <>
      <FolioMasthead folio={data} standing={standing} isOwner={isOwner} />
      <nav aria-label={t("nav.label")} className="sticky top-14 z-30 border-b border-line bg-bg">
        <Frame className="overflow-x-auto [mask-image:linear-gradient(to_right,black_88%,transparent)] lg:[mask-image:none]">
          <ul className="flex min-w-max items-center gap-8 py-3">
            {sections.map((s) => (
              <li key={s}>
                <a href={`#${s}`} className="rounded-control text-ui-md text-ink-2 outline-none hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus">
                  {t(`nav.${s}`)}
                </a>
              </li>
            ))}
          </ul>
        </Frame>
      </nav>
      <Frame>
        {showWork ? (
          <SelectedWork items={data.portfolio} people={people} isOwner={isOwner} evidenceLabels={evidenceLabels} />
        ) : null}
        {/* Phones: the work first, then who they are (desktop keeps this under the name). */}
        <FolioAbout folio={data} isOwner={isOwner} withActivity className="grid border-t border-line py-10 lg:hidden" />
        <div className={showWork ? "border-t border-line" : undefined}>
          <SkillBands skills={data.skills} handle={data.user.handle} activeSkill={activeSkill} />
        </div>
        <EvidenceLedger
          evidence={ledger}
          handle={data.user.handle}
          activeSkill={activeSkill}
          awaitingDecision={awaitingDecision}
          pieceTitles={pieceTitles}
        />
        <div className="grid grid-cols-1 gap-x-12 border-t border-line lg:grid-cols-2">
          <CreditsMasthead credits={data.credits} />
          <BriefOutcomes briefs={data.briefs} />
        </div>
      </Frame>
    </>
  );
}
