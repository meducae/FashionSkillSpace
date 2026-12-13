"use client";
/**
 * Upload your own 3D garment (UX v3, D-022): the second way to start a piece, next to the garment builder (/create).
 * A GLB / self-contained glTF from CLO 3D, Marvelous Designer, Browzwear or Blender. Upload problems are explained in
 * plain words from the pipeline's stable error codes. Opens by itself with `?upload=1` (the builder links here).
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DropZone, FileTrigger } from "react-aria-components";
import { Button, Dialog, DialogTrigger, Modal, Select, SelectItem, TextField } from "@/ui";
import { Icon } from "@/icons";
import { ApiRequestError, api } from "@/features/workspace/data/api";
import { UploadProblemAlert, uploadProblemFrom, type UploadProblem } from "./UploadProblem";

const CATEGORIES = ["dress", "coat", "jacket", "shirt", "top", "trousers", "skirt", "other"] as const;
type Category = (typeof CATEGORIES)[number];
const MAX_BYTES = 60 * 1024 * 1024;

export function UploadPieceDialog({ projectId, initialOpen = false }: { projectId: string; initialOpen?: boolean }) {
  const t = useTranslations("project");
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<UploadProblem | null>(null);
  const [phase, setPhase] = useState<"idle" | "upload" | "create">("idle");
  const [error, setError] = useState<string | null>(null);

  const pickFile = (f: File | null) => {
    setProblem(null);
    setError(null);
    if (!f) return setFile(null);
    const ext = f.name.toLowerCase().split(".").pop();
    if (ext !== "glb" && ext !== "gltf") return setProblem({ code: "not_gltf", messages: [] }), setFile(null);
    if (f.size > MAX_BYTES) return setProblem({ code: "too_large", messages: [] }), setFile(null);
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.(glb|gltf)$/i, "").replace(/[-_]+/g, " "));
  };

  const ready = title.trim().length > 0 && !!category && !!file;

  async function submit() {
    if (!ready || !file || !category) return;
    setError(null);
    setProblem(null);
    try {
      setPhase("upload");
      const asset = await api.uploadAsset(projectId, file);
      setPhase("create");
      const design = await api.createDesign(projectId, { title: title.trim(), category, assetId: asset.id });
      setOpen(false);
      router.push(`/projects/${projectId}/atelier/${design.id}`);
    } catch (e) {
      const explained = uploadProblemFrom(e);
      if (explained) setProblem(explained);
      else if (e instanceof ApiRequestError && e.offline) setError(t("create.offline"));
      else setError(t("create.failed"));
    } finally {
      setPhase("idle");
    }
  }

  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button variant="secondary" size="md" icon={<Icon name="upload" size={16} />}>
        {t("create.upload")}
      </Button>
      <Modal size="md" isDismissable={phase === "idle"} className="flex max-h-[calc(100dvh-12vh-1rem)] flex-col">
        <Dialog
          title={t("create.upload")}
          footer={
            <div className="flex w-full items-center justify-end gap-2">
              <span className="mr-auto text-ui-sm text-ink-3" role="status" aria-live="polite">
                {phase === "upload" ? t("create.uploading") : phase === "create" ? t("create.creating") : ""}
              </span>
              <Button variant="quiet" size="sm" isDisabled={phase !== "idle"} onPress={() => setOpen(false)}>
                {t("create.cancel")}
              </Button>
              <Button variant="primary" size="sm" isPending={phase !== "idle"} isDisabled={!ready} onPress={() => void submit()}>
                {t("create.submit")}
              </Button>
            </div>
          }
        >
          <div className="flex flex-col gap-4">
            <DropZone
              aria-label={t("create.drop")}
              onDrop={async (e) => {
                const item = e.items.find((i) => i.kind === "file");
                if (item && item.kind === "file") pickFile(await item.getFile());
              }}
              className="flex flex-col items-center gap-2 rounded-field border border-dashed border-line-strong px-4 py-8 text-center data-[drop-target]:border-focus data-[drop-target]:bg-surface-2"
            >
              <Icon name="upload" size={24} />
              <p className="text-ui-md text-ink">{file ? file.name : t("create.drop")}</p>
              <p className="text-ui-sm text-ink-3">{t("create.formats")}</p>
              <FileTrigger acceptedFileTypes={[".glb", ".gltf", "model/gltf-binary", "model/gltf+json"]} onSelect={(files) => pickFile(files?.[0] ?? null)}>
                <Button variant="secondary" size="sm">
                  {t("create.choose")}
                </Button>
              </FileTrigger>
            </DropZone>
            <p className="text-ui-sm text-ink-3">{t("create.interop")}</p>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <TextField label={t("create.name")} value={title} onChange={setTitle} maxLength={120} isRequired />
              <Select
                label={t("create.category")}
                selectedKey={category}
                onSelectionChange={(k) => setCategory(String(k) as Category)}
                isRequired
              >
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} id={c}>
                    {t(`category.${c}`)}
                  </SelectItem>
                ))}
              </Select>
            </div>
            {problem && <UploadProblemAlert problem={problem} />}
            {error && (
              <p role="alert" className="text-ui-sm text-danger">
                {error}
              </p>
            )}
          </div>
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}
