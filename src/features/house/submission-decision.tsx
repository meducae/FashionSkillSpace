"use client";
/**
 * Brand decision on a submission (shortlist · select · decline) with written feedback. The decision is a human act;
 * shortlisting/selecting creates verified evidence for every team member, which the dialog says before confirming.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { requestJson } from "@/features/shell/api-client";
import { Button, Dialog, DialogTrigger, InlineAlert, Modal, TextArea, toast } from "@/ui";

type Decision = "shortlisted" | "selected" | "declined";
const ACTION_KEY: Record<Decision, "shortlist" | "select" | "decline"> = {
  shortlisted: "shortlist",
  selected: "select",
  declined: "decline",
};

export function SubmissionDecision({
  submissionId,
  projectTitle,
  current,
}: {
  submissionId: string;
  projectTitle: string;
  current: "submitted" | "shortlisted" | "selected" | "declined";
}) {
  const options: Decision[] =
    current === "submitted" ? ["shortlisted", "selected", "declined"] : current === "shortlisted" ? ["selected", "declined"] : [];
  if (options.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((d) => (
        <DecisionDialog key={d} submissionId={submissionId} projectTitle={projectTitle} decision={d} />
      ))}
    </div>
  );
}

function DecisionDialog({
  submissionId,
  projectTitle,
  decision,
}: {
  submissionId: string;
  projectTitle: string;
  decision: Decision;
}) {
  const t = useTranslations("house.brief.submissions.decide");
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const action = t(ACTION_KEY[decision]);

  function confirm(close: () => void) {
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson(`/api/submissions/${encodeURIComponent(submissionId)}/decision`, {
        method: "POST",
        body: { status: decision, feedback: feedback.trim() },
      });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      close();
      toast.success(`${action}: ${projectTitle}`);
      router.refresh();
    });
  }

  return (
    <DialogTrigger>
      <Button variant={decision === "selected" ? "primary" : decision === "declined" ? "quiet" : "secondary"}>{action}</Button>
      <Modal isDismissable={!pending}>
        <Dialog title={t("title", { action, project: projectTitle })}>
          {({ close }) => (
            <div className="flex flex-col gap-4">
              {decision !== "declined" ? <InlineAlert tone="info">{t("evidence")}</InlineAlert> : null}
              <TextArea
                label={t("feedback")}
                description={t("feedbackHint")}
                value={feedback}
                onChange={setFeedback}
                maxLength={4000}
              />
              {failed ? <InlineAlert tone="danger">{t("failed")}</InlineAlert> : null}
              <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
                <Button variant="quiet" onPress={close} isDisabled={pending}>
                  {t("cancel")}
                </Button>
                <Button variant={decision === "declined" ? "danger" : "primary"} isPending={pending} onPress={() => confirm(close)}>
                  {pending ? t("saving") : t("confirm")}
                </Button>
              </div>
            </div>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}
