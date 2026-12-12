import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SKILLS, type SkillId } from "@/contracts/skills";
import { BriefOutcomes, CreditsMasthead } from "@/features/folio/credits-and-briefs";
import { EvidenceLedger } from "@/features/folio/evidence-ledger";
import { FolioMasthead } from "@/features/folio/masthead";
import { SelectedWork } from "@/features/folio/selected-work";
import { SkillBands } from "@/features/folio/skill-bands";
import { computeStanding, creditNameIndex, evidenceForSkill } from "@/features/folio/standing";
import { getFolio } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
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

/** Route params may arrive percent-encoded; a malformed sequence is simply not a Folio. */
function decodeHandle(raw: string): string | null {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export default async function FolioPage({ params, searchParams }: PageProps<"/u/[handle]">) {
  const [{ handle: rawHandle }, sp] = await Promise.all([params, searchParams]);
  const handle = decodeHandle(rawHandle);
  if (!handle) notFound();
  const rawSkill = Array.isArray(sp.skill) ? sp.skill[0] : sp.skill;
  const activeSkill = (SKILLS as readonly string[]).includes(rawSkill ?? "") ? (rawSkill as SkillId) : null;

  const [t, ts, folio, viewer] = await Promise.all([
    getTranslations("folio"),
    getTranslations("shell.error"),
    getFolio(handle),
    getPublicViewer(),
  ]);

  if (!folio.ok) {
    return (
      <PublicShell>
        <StatusPage
          eyebrow={t("masthead.eyebrow")}
          title={t("error")}
          body={ts("body")}
          actions={[]}
          aside={<RetryButton label={t("retry")} />}
        />
      </PublicShell>
    );
  }
  if (!folio.data) notFound();

  const data = folio.data;
  const isOwner = viewer?.handle === data.user.handle;
  const standing = computeStanding(data.evidence);
  const ledger = evidenceForSkill(data.evidence, activeSkill);
  const people = Object.fromEntries(creditNameIndex(data));

  return (
    <PublicShell>
      <FolioMasthead folio={data} standing={standing} isOwner={isOwner} />
      <nav aria-label={t("nav.label")} className="sticky top-14 z-30 border-b border-line bg-bg">
        <Frame className="overflow-x-auto">
          <ul className="flex min-w-max items-center gap-8 py-3">
            {SECTIONS.map((s) => (
              <li key={s}>
                <a href={`#${s}`} className="text-ui-sm tracking-caps text-ink-2 uppercase hover:text-ink">
                  {t(`nav.${s}`)}
                </a>
              </li>
            ))}
          </ul>
        </Frame>
      </nav>
      <Frame>
        <SelectedWork items={data.portfolio} people={people} isOwner={isOwner} />
        <div className="border-t border-line">
          <SkillBands skills={data.skills} handle={data.user.handle} activeSkill={activeSkill} />
        </div>
        <EvidenceLedger evidence={ledger} handle={data.user.handle} activeSkill={activeSkill} />
        <div className="grid grid-cols-1 gap-x-12 border-t border-line lg:grid-cols-2">
          <CreditsMasthead credits={data.credits} />
          <BriefOutcomes briefs={data.briefs} />
        </div>
      </Frame>
    </PublicShell>
  );
}
