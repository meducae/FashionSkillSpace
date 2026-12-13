"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { requestJson } from "@/features/shell/api-client";
import { Button } from "@/ui";

/** Accept or decline an invitation. Accepting takes you straight to where the work happens. */
export function InvitationActions({ invitationId, openHref }: { invitationId: string; openHref: string }) {
  const t = useTranslations("studio.invitation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [acting, setActing] = useState<"accept" | "decline" | null>(null);
  const [failed, setFailed] = useState(false);

  function respond(action: "accept" | "decline") {
    setActing(action);
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson(`/api/invitations/${encodeURIComponent(invitationId)}/${action}`, { method: "POST" });
      if (!res.ok) {
        setFailed(true);
        setActing(null);
        return;
      }
      if (action === "accept") router.push(openHref);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="primary" isPending={pending && acting === "accept"} isDisabled={pending} onPress={() => respond("accept")}>
        {t("accept")}
      </Button>
      <Button size="sm" variant="quiet" isPending={pending && acting === "decline"} isDisabled={pending} onPress={() => respond("decline")}>
        {t("decline")}
      </Button>
      {failed ? (
        <p role="alert" className="w-full text-ui-md text-danger">
          {t("failed")}
        </p>
      ) : null}
    </div>
  );
}
