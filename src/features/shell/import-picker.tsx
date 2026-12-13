"use client";
/**
 * Import 3D (FDS §05, D-023): your own 3D garment (CLO 3D, Marvelous Designer, Blender) becomes a piece in a project,
 * so first choose which project, or start one. The upload itself is the project's own dialog (uiws: UploadPieceDialog,
 * opened by /projects/<id>?upload=1). OWNER: atelier-uipub.
 * Mounted only while open, so every opening starts from a fresh list.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { ProjectSummary } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Button, Dialog, InlineAlert, Modal, SkeletonText } from "@/ui";
import { cx } from "@/ui/cx";
import { nativeFocusRing } from "@/ui/focus";
import { requestJson } from "./api-client";
import { routes } from "./routes";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; projects: ProjectSummary[] };

/** Only projects where you may both add a piece and bring in a 3D file (platform capabilities). */
const PROJECTS_URL = "/api/projects?can=design.create,asset.import";

export function ImportPicker({
  onOpenChange,
  onNewProject,
}: {
  onOpenChange: (open: boolean) => void;
  /** Start a project instead; the caller opens New project and continues to its upload dialog. */
  onNewProject: () => void;
}) {
  const t = useTranslations("shell.create.importPicker");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestJson<ProjectSummary[]>(PROJECTS_URL, { signal: controller.signal }).then((res) => {
      if (controller.signal.aborted) return;
      setLoad(res.ok ? { state: "ready", projects: res.data } : { state: "error" });
    });
    return () => controller.abort();
  }, [attempt]);

  const none = load.state === "ready" && load.projects.length === 0;

  return (
    <Modal isOpen onOpenChange={onOpenChange}>
      <Dialog title={t("title")}>
        {({ close }) => (
          <div className="flex flex-col gap-4">
            <p className="text-ui-md text-ink-2">{t("lede")}</p>

            {load.state === "loading" ? (
              <div role="status" aria-label={t("loading")}>
                <SkeletonText lines={3} />
              </div>
            ) : load.state === "error" ? (
              <InlineAlert
                tone="danger"
                action={
                  <Button
                    size="sm"
                    onPress={() => {
                      setLoad({ state: "loading" });
                      setAttempt((n) => n + 1);
                    }}
                  >
                    {t("retry")}
                  </Button>
                }
              >
                {t("error")}
              </InlineAlert>
            ) : none ? (
              <p className="text-body-sm text-ink-2">{t("empty")}</p>
            ) : (
              <ul className="-mx-2 flex max-h-[50svh] flex-col gap-1 overflow-y-auto">
                {load.projects.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={routes.projectUpload(p.id)}
                      onClick={close}
                      className={cx(
                        "flex min-h-12 items-center gap-3 rounded-(--ui-r-row) px-2 py-2 text-ink transition-colors hover:bg-(color:--ui-tone-2) active:bg-(color:--ui-tone-3)",
                        nativeFocusRing,
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-ui-md">{p.title}</span>
                        {p.brief ? (
                          <span className="truncate text-ui-sm text-ink-3">
                            {p.brief.brand.name} · {p.brief.title}
                          </span>
                        ) : null}
                      </span>
                      <Icon name="chevron-right" size={16} className="shrink-0 text-ink-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button variant="quiet" onPress={close}>
                {t("cancel")}
              </Button>
              <Button
                variant={none ? "primary" : "secondary"}
                icon={<Icon name="plus" size={16} />}
                onPress={() => {
                  close();
                  onNewProject();
                }}
              >
                {t("newProject")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </Modal>
  );
}
