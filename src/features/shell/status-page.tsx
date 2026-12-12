import Link from "next/link";
import type { ReactNode } from "react";
import { cx, Eyebrow, Frame } from "./editorial";

export interface StatusAction {
  label: string;
  href?: string;
  onPress?: () => void;
  primary?: boolean;
}

const actionClass = (primary?: boolean) =>
  cx(
    "inline-flex h-11 items-center px-5 text-ui-sm tracking-caps uppercase transition-colors duration-[var(--a-dur-1)] ease-atelier-out",
    primary ? "bg-ink text-ink-inverse hover:bg-ink-2" : "border border-line-strong text-ink hover:border-ink",
  );

/** Editorial full-page status (404, errors, empty sections that are a whole page). */
export function StatusPage({
  eyebrow,
  title,
  body,
  actions,
  aside,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actions: StatusAction[];
  aside?: ReactNode;
}) {
  return (
    <Frame className="grid min-h-[62dvh] grid-cols-1 content-center gap-10 py-20 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mt-6 max-w-[18ch] font-display text-display-lg text-balance">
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
