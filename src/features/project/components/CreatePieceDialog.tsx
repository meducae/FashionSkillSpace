"use client";
/**
 * New piece: start from a library garment or import a GLB / self-contained glTF (CLO 3D, Browzwear, Marvelous,
 * Blender exports). Upload problems are explained in plain words from the pipeline's stable error codes.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DropZone, FileTrigger, type Key } from "react-aria-components";
import { Button, Dialog, DialogTrigger, GridList, GridListItem, Modal, Select, SelectItem, Tab, TabList, TabPanel, Tabs, TextField } from "@/ui";
import { Icon } from "@/icons";
import { ApiRequestError, api } from "@/features/workspace/data/api";
import type { LibraryItem } from "@/features/workspace/data/types";

const CATEGORIES = ["dress", "coat", "jacket", "shirt", "top", "trousers", "skirt", "other"] as const;
const MAX_BYTES = 60 * 1024 * 1024;
const UPLOAD_CODES = ["not_gltf", "too_large", "external_resources", "invalid_gltf", "too_many_triangles", "texture_too_large", "unsupported_extension"] as const;

type Source = "library" | "upload";

interface UploadProblem {
  code: string;
  messages: string[];
}

export function CreatePieceDialog({
  projectId,
  garments,
  initialGarment,
  locale,
}: {
  projectId: string;
  garments: LibraryItem[];
  initialGarment: string | null;
  locale: "uz" | "ru" | "en";
}) {
  const t = useTranslations("project");
  const router = useRouter();
  const [open, setOpen] = useState(!!initialGarment);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("dress");
  const available = garments.filter((g) => g.asset);
  const [source, setSource] = useState<Source>(available.length ? "library" : "upload");
  const [garmentId, setGarmentId] = useState<string | null>(initialGarment && available.some((g) => g.id === initialGarment) ? initialGarment : null);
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

  const garment = available.find((g) => g.id === garmentId) ?? null;
  const ready = title.trim().length > 0 && (source === "library" ? !!garment : !!file);

  async function submit() {
    if (!ready) return;
    setError(null);
    setProblem(null);
    try {
      let assetId: string;
      if (source === "library") {
        assetId = garment!.asset!.id;
      } else {
        setPhase("upload");
        const asset = await api.uploadAsset(projectId, file!);
        assetId = asset.id;
      }
      setPhase("create");
      const design = await api.createDesign(projectId, { title: title.trim(), category, assetId });
      setOpen(false);
      router.push(`/projects/${projectId}/atelier/${design.id}`);
    } catch (e) {
      // The platform answers asset_* codes and puts the pipeline's own code in details.pipelineCode.
      const details = e instanceof ApiRequestError ? (e.details as { pipelineCode?: string; messages?: { message: string }[] } | undefined) : undefined;
      const pipelineCode = details?.pipelineCode ?? (e instanceof ApiRequestError ? e.code : "");
      if (e instanceof ApiRequestError && (UPLOAD_CODES as readonly string[]).includes(pipelineCode)) {
        setProblem({ code: pipelineCode, messages: (details?.messages ?? []).map((m) => m.message).slice(0, 6) });
      } else if (e instanceof ApiRequestError && e.offline) setError(t("create.offline"));
      else setError(t("create.failed"));
    } finally {
      setPhase("idle");
    }
  }

  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button variant="primary" size="md" icon={<Icon name="plus" size={16} />}>
        {t("create.open")}
      </Button>
      <Modal size="lg" isDismissable={phase === "idle"}>
        <Dialog
          title={t("create.title")}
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
            <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
              <TextField label={t("create.name")} placeholder={t("create.namePlaceholder")} value={title} onChange={setTitle} maxLength={120} isRequired autoFocus />
              <Select label={t("create.category")} selectedKey={category} onSelectionChange={(k) => setCategory(String(k) as typeof category)}>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} id={c}>
                    {t(`category.${c}`)}
                  </SelectItem>
                ))}
              </Select>
            </div>
            <Tabs selectedKey={source} onSelectionChange={(k: Key) => setSource(k as Source)}>
              <TabList aria-label={t("create.source")}>
                <Tab id="library">{t("create.fromLibrary")}</Tab>
                <Tab id="upload">{t("create.upload")}</Tab>
              </TabList>
              <TabPanel id="library" className="pt-3">
                {available.length === 0 ? (
                  <p className="text-ui-md text-ink-3">{t("create.libraryEmpty")}</p>
                ) : (
                  <GridList
                    aria-label={t("create.fromLibrary")}
                    layout="grid"
                    selectionMode="single"
                    selectedKeys={garmentId ? [garmentId] : []}
                    onSelectionChange={(keys) => {
                      const id = keys === "all" ? null : ([...keys][0] as string | undefined) ?? null;
                      setGarmentId(id);
                      const g = available.find((x) => x.id === id);
                      if (g && !title) setTitle(g.name[locale] || g.name.en);
                    }}
                    className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto"
                  >
                    {available.map((g) => (
                      <GridListItem key={g.id} id={g.id} textValue={g.name[locale] || g.name.en}>
                        <div className="flex w-full flex-col gap-1">
                          {g.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element -- library thumbnail
                            <img src={g.thumbnail} alt="" className="aspect-square w-full rounded-media bg-surface-2 object-cover" />
                          ) : (
                            <span aria-hidden className="flex aspect-square w-full items-center justify-center rounded-media bg-surface-2 text-ink-3">
                              <Icon name="hanger" size={24} />
                            </span>
                          )}
                          <span className="truncate text-ui-sm text-ink">{g.name[locale] || g.name.en}</span>
                          <span className="truncate text-ui-xs text-ink-3">
                            {g.license.license} · {g.license.author}
                          </span>
                        </div>
                      </GridListItem>
                    ))}
                  </GridList>
                )}
              </TabPanel>
              <TabPanel id="upload" className="flex flex-col gap-3 pt-3">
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
              </TabPanel>
            </Tabs>
            {problem && (
              <div role="alert" className="flex flex-col gap-1 rounded-control border border-danger/40 px-3 py-2">
                <p className="text-ui-md text-danger">{t(`create.errors.${problem.code}.title` as never)}</p>
                <p className="text-ui-sm text-ink-2">{t(`create.errors.${problem.code}.help` as never)}</p>
                {problem.messages.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 font-mono text-ui-xs text-ink-3">
                    {problem.messages.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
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
