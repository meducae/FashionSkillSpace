"use client";
/**
 * "Update garment file" (D-020): a re-exported GLB/glTF becomes the next version of this piece. The server carries
 * colours and fabrics over by part id, reports kept/new/removed parts and flags notes on vanished parts for re-pinning.
 * Refused files are explained exactly as in New piece.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DropZone, FileTrigger } from "react-aria-components";
import { Button, Dialog, Modal, TextField, toast } from "@/ui";
import { Icon } from "@/icons";
import { UploadProblemAlert, uploadProblemFrom, type UploadProblem } from "@/features/project/components/UploadProblem";
import { ApiRequestError } from "../data/api";
import { displayPartName } from "../data/part-name";
import type { GarmentUpdateDTO } from "@/contracts/domain";
import type { GarmentReport } from "../data/types";
import { usePartNames } from "../data/usePartNames";
import { isDirty } from "../state/workspace";
import { useStore } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";
import { DIALOG_FIT } from "./layout";

const ACCEPT = [".glb", ".gltf", "model/gltf-binary", "model/gltf+json"];

/** "Garment file updated · 5 parts kept · 1 new · 1 removed" */
export function useGarmentReportText() {
  const t = useTranslations("workspace");
  return (r: GarmentReport) =>
    [
      t("garment.updated", { number: r.versionNumber }),
      t("garment.kept", { count: r.kept }),
      r.added.length > 0 ? t("garment.added", { count: r.added.length }) : null,
      r.removed.length > 0 ? t("garment.removed", { count: r.removed.length }) : null,
    ]
      .filter(Boolean)
      .join(" · ");
}

export function GarmentDialog() {
  const t = useTranslations("workspace");
  const tp = useTranslations("project");
  const { store, actions, lookups } = useWorkspace();
  const partNames = usePartNames();
  const dirty = useStore(store, (s) => isDirty(s));
  const reportText = useGarmentReportText();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<UploadProblem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = (f: File | null) => {
    setFile(f);
    setProblem(null);
    setError(null);
  };

  const report = (result: GarmentUpdateDTO): GarmentReport => {
    const newParts = new Map(result.asset.manifest.parts.map((p) => [p.id, p]));
    return {
      versionNumber: result.version.number,
      kept: Math.max(0, result.asset.manifest.parts.length - result.parts.added.length),
      added: result.parts.added.map((id) => displayPartName(newParts.get(id)?.name, id, partNames)),
      // Removed parts are named from the garment being replaced (still in this studio's lookups).
      removed: result.parts.removed.map((id) => lookups.part(id)?.name ?? displayPartName(null, id, partNames)),
      repin: result.notesNeedingRepin.length,
    };
  };

  const submit = async () => {
    if (!file) return;
    setPending(true);
    setProblem(null);
    setError(null);
    try {
      const result = await actions.updateGarment(file, note);
      const r = report(result);
      store.set({ garmentReport: r, dialog: null });
      toast({
        title: reportText(r),
        description: r.repin > 0 ? t("garment.repin", { count: r.repin }) : undefined,
        tone: "success",
      });
    } catch (e) {
      const explained = uploadProblemFrom(e);
      if (explained) setProblem(explained);
      else if (e instanceof ApiRequestError && e.status === 409) {
        setError(t("garment.conflict"));
        router.refresh();
      } else if (e instanceof ApiRequestError && e.offline) setError(tp("create.offline"));
      else setError(t("garment.failed"));
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal className={DIALOG_FIT} isOpen isDismissable={!pending} onOpenChange={(o) => !o && actions.closeDialog()} size="md">
      <Dialog
        title={t("garment.title")}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="quiet" size="sm" isDisabled={pending} onPress={() => actions.closeDialog()}>
              {t("common.cancel")}
            </Button>
            {dirty ? (
              <Button variant="primary" size="sm" onPress={() => actions.openDialog({ kind: "save" })}>
                {t("actions.saveVersion")}
              </Button>
            ) : (
              <Button variant="primary" size="sm" isPending={pending} isDisabled={!file} onPress={() => void submit()}>
                {pending ? t("garment.updating") : t("garment.submit")}
              </Button>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-ui-sm text-ink-2">{t("garment.explain")}</p>
          {dirty ? (
            <p role="status" className="text-ui-sm text-ink">
              {t("garment.dirty")}
            </p>
          ) : (
            <>
              <DropZone
                aria-label={tp("create.drop")}
                isDisabled={pending}
                onDrop={async (e) => {
                  const item = e.items.find((i) => i.kind === "file");
                  if (item && item.kind === "file") pick(await item.getFile());
                }}
                className="flex flex-col items-center gap-2 rounded-field border border-dashed border-line-strong px-4 py-6 text-center data-[drop-target]:border-focus data-[drop-target]:bg-surface-2"
              >
                <Icon name="upload" size={24} />
                <p className="text-ui-md text-ink">{file ? file.name : tp("create.drop")}</p>
                <p className="text-ui-sm text-ink-3">{tp("create.formats")}</p>
                <FileTrigger acceptedFileTypes={ACCEPT} onSelect={(files) => pick(files?.[0] ?? null)}>
                  <Button variant="secondary" size="sm" isDisabled={pending}>
                    {tp("create.choose")}
                  </Button>
                </FileTrigger>
              </DropZone>
              <TextField
                label={t("garment.note")}
                placeholder={t("garment.notePlaceholder")}
                value={note}
                onChange={setNote}
                maxLength={200}
                isDisabled={pending}
              />
            </>
          )}
          {problem && <UploadProblemAlert problem={problem} />}
          {error && (
            <p role="alert" className="text-ui-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    </Modal>
  );
}
