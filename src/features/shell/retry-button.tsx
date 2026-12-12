"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Re-runs the server render of the current route (used by section-level error states). */
export function RetryButton({ label }: { label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => startTransition(() => router.refresh())}
      className="text-ui-sm tracking-caps text-ink uppercase underline decoration-line-strong underline-offset-4 hover:decoration-ink disabled:text-ink-3"
    >
      {label}
    </button>
  );
}
