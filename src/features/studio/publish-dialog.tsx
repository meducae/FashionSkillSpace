"use client";
/**
 * Publish an approved, credited version to your Folio. Publication is an explicit act by the contributor, checked by
 * the platform against the brief's IP terms (architecture §5); a refusal is shown in plain words.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { requestJson } from "@/features/shell/api-client";
import { Button, Dialog, DialogTrigger, InlineAlert, Modal, TextArea, TextField, toast } from "@/ui";

export function PublishDialog({ versionId, defaultTitle }: { versionId: string; defaultTitle: string }) {
  const t = useTranslations("studio.publish");
  const router = useRouter();
  const [title, setTitle] = useState(defaultTitle);
  const [statement, setStatement] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function publish(close: () => void) {
    setError(null);
    startTransition(async () => {
      const res = await requestJson("/api/portfolio", {
        method: "POST",
        body: { versionId, title: title.trim(), statement: statement.trim() },
      });
      if (!res.ok) {
        setError(res.code === "portfolio_not_allowed" ? t("notAllowed") : t("failed"));
        return;
      }
      close();
      toast.success(t("done"));
      router.refresh();
    });
  }

  return (
    <DialogTrigger>
      <Button size="sm">{t("action")}</Button>
      <Modal isDismissable={!pending}>
        <Dialog title={t("dialogTitle")}>
          {({ close }) => (
            <div className="flex flex-col gap-4">
              <TextField label={t("titleLabel")} value={title} onChange={setTitle} isRequired maxLength={120} />
              <TextArea
                label={t("statement")}
                description={t("statementHint")}
                value={statement}
                onChange={setStatement}
                maxLength={2000}
              />
              {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button variant="quiet" onPress={close} isDisabled={pending}>
                  {t("cancel")}
                </Button>
                <Button variant="primary" isPending={pending} isDisabled={!title.trim()} onPress={() => publish(close)}>
                  {pending ? t("publishing") : t("confirm")}
                </Button>
              </div>
            </div>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}
