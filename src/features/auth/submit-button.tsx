"use client";
import { Button } from "react-aria-components";
import { cx } from "@/features/shell/editorial";

/** Form submit with a real pending state (disabled + announced) while the request is in flight. */
export function SubmitButton({
  pending,
  label,
  pendingLabel,
  className,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  className?: string;
}) {
  return (
    <Button
      type="submit"
      isPending={pending}
      className={cx(
        "inline-flex h-12 min-w-44 items-center justify-center gap-3 bg-ink px-6 text-ui-sm tracking-caps text-ink-inverse uppercase",
        "transition-colors duration-[var(--a-dur-1)] ease-atelier-out hover:bg-ink-2 data-pending:bg-ink-2",
        "outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
        className,
      )}
    >
      {pending ? (
        <>
          <span
            aria-hidden="true"
            className="size-3 animate-spin rounded-pill border border-ink-inverse/40 border-t-ink-inverse motion-reduce:animate-none"
          />
          <span>{pendingLabel}</span>
        </>
      ) : (
        label
      )}
    </Button>
  );
}
