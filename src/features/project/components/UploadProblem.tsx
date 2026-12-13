"use client";
/**
 * Why a garment file was refused, explained the same way wherever a GLB/glTF is uploaded (New piece, Update garment
 * file). The platform answers asset_* codes and puts the pipeline's own code in details.pipelineCode.
 */
import { useTranslations } from "next-intl";
import { ApiRequestError } from "@/features/workspace/data/api";

export const UPLOAD_CODES = ["not_gltf", "too_large", "external_resources", "invalid_gltf", "too_many_triangles", "texture_too_large", "unsupported_extension"] as const;

export interface UploadProblem {
  code: string;
  messages: string[];
}

/** The explained problem for a refused file, or null when the error is something else (network, conflict, …). */
export function uploadProblemFrom(e: unknown): UploadProblem | null {
  if (!(e instanceof ApiRequestError)) return null;
  const details = e.details as { pipelineCode?: string; messages?: { message: string }[] } | undefined;
  const code = details?.pipelineCode ?? e.code;
  if (!(UPLOAD_CODES as readonly string[]).includes(code)) return null;
  return { code, messages: (details?.messages ?? []).map((m) => m.message).slice(0, 6) };
}

export function UploadProblemAlert({ problem }: { problem: UploadProblem }) {
  const t = useTranslations("project");
  return (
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
  );
}
