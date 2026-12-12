"use client";
/**
 * DEV STUB — stands in for `AtelierViewer` from "@/three/viewer" (codex-engine) until the engine lands.
 * Implements the contract's props (src/contracts/viewport.ts) and renders nothing 3D: an honest placeholder
 * stage, never a fake render. Delete this file when "@/three/viewer" exists and swap the import in
 * src/features/shell/viewer-stage.tsx.
 */
import { useTranslations } from "next-intl";
import type { AtelierViewerProps } from "@/contracts/viewport";
import { cx } from "../editorial";

export default function AtelierViewerStub({ state, className }: AtelierViewerProps) {
  const t = useTranslations("shell.viewer");
  const parts = Object.keys(state.parts).length;
  return (
    <div
      role="img"
      aria-label={t("pending")}
      className={cx("flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-2 text-center", className)}
    >
      <p className="font-mono text-label text-ink-3 uppercase">{t("pending")}</p>
      <p className="font-mono text-ui-xs text-ink-3">
        {state.schema} · {t("parts", { count: parts })}
      </p>
    </div>
  );
}
