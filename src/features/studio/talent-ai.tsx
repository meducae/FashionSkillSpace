"use client";
/**
 * atelier-ai's TalentRecommendations, placed on /studio/talent. The AI ranks only the candidates shown on the page
 * (≤12) and cites evidence for every claim; shortlisting stays the house's own action, recorded with the run id.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { TalentRecommendations } from "@/features/ai";
import { requestJson } from "@/features/shell/api-client";
import { routes } from "@/features/shell/routes";
import { toast } from "@/ui";

export function TalentAi({
  briefId,
  candidateIds,
  shortlistedIds,
}: {
  briefId: string;
  candidateIds: string[];
  shortlistedIds: string[];
}) {
  const t = useTranslations("studio.talent");
  const router = useRouter();
  const shortlisted = useMemo(() => new Set(shortlistedIds), [shortlistedIds]);

  async function onShortlist(userId: string, runId: string) {
    const res = await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/shortlist`, {
      method: "POST",
      body: { userId, note: "", aiRunId: runId },
    });
    if (!res.ok) {
      toast.error(t("shortlistFailed"));
      return;
    }
    router.refresh();
  }

  return (
    <TalentRecommendations
      hideTitle
      briefId={briefId}
      candidateIds={candidateIds.slice(0, 12)}
      shortlistedIds={shortlisted}
      onShortlist={onShortlist}
      evidenceHref={(handle, evidenceId) => routes.evidence(handle, evidenceId)}
    />
  );
}
