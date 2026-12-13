import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "@/ui/button-styles";
import { Eyebrow, Frame } from "./editorial";

export interface StatusAction {
  label: string;
  href?: string;
  onPress?: () => void;
  primary?: boolean;
}

const actionClass = (primary?: boolean) => buttonStyles({ variant: primary ? "primary" : "secondary", size: "lg" });

/** Editorial full-page status (404, errors, empty sections that are a whole page). */
export function StatusPage({
  eyebrow,
  title,
  body,
  actions,
  aside,
}: {
  /** @deprecated v2 has no eyebrows; kept optional for callers outside uipub. */
  eyebrow?: string;
  title: string;
  body: string;
  actions: StatusAction[];
  aside?: ReactNode;
}) {
  return (
    <Frame className="grid min-h-[62dvh] grid-cols-1 content-center gap-10 py-20 lg:grid-cols-12">
      <div className="lg:col-span-8">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className="mt-6 font-display text-display-md text-balance font-bold sm:text-display-lg">
          {title}
        </h1>
        <p className="mt-6 max-w-[52ch] text-body-md text-ink-2">{body}</p>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          {actions.map((a) =>
            a.href ? (
              <Link key={a.label} href={a.href} className={actionClass(a.primary)}>
                {a.label}
              </Link>
            ) : (
              <button key={a.label} type="button" onClick={a.onPress} className={actionClass(a.primary)}>
                {a.label}
              </button>
            ),
          )}
        </div>
      </div>
      {aside ? <div className="lg:col-span-4 lg:self-end">{aside}</div> : null}
    </Frame>
  );
}
