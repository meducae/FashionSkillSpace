"use client";
/**
 * The demo rail (D-021): a quiet control that appears only on the guided demo path (cookie set by /demo/step), so the
 * presenter moves through the real product in one click per step and returns to the presentation. It also obeys the
 * presenter view's "navigate" messages (same-origin BroadcastChannel; targets limited to demo steps and the deck).
 * Links are plain anchors: each step signs in, so none may be prefetched.
 */
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { CHANNEL, parseMessage } from "../deck/channel";
import { cx } from "@/ui/cx";
import { DEMO_PATH_COOKIE, DEMO_STEP_COOKIE, DEMO_STEPS, isDemoStep, type DemoStepSlug } from "../flagship";

const RAIL = DEMO_STEPS.filter((s) => s.inRail);

const ATELIER = /^\/projects\/[^/]+\/atelier\//;

/** Whether the step last taken still describes this page (studio and result share it; create ends in a studio). */
function stillOn(step: DemoStepSlug, path: string): boolean {
  if (step === "create") return path.startsWith("/create") || ATELIER.test(path);
  if (step === "studio" || step === "result") return ATELIER.test(path);
  return stepFor(path) === step;
}

const lastStep = (): string => document.cookie.split("; ").find((c) => c.startsWith(`${DEMO_STEP_COOKIE}=`))?.split("=")[1] ?? "";

function stepFor(path: string): DemoStepSlug | null {
  if (path.startsWith("/create")) return "create";
  if (path.startsWith("/briefs/")) return "brief";
  if (/^\/projects\/[^/]+\/atelier\//.test(path)) return "studio";
  if (/^\/projects\/[^/]+\/reviews\//.test(path)) return "signoff";
  if (/^\/projects\/[^/]+\/?$/.test(path)) return "team";
  if (path.startsWith("/u/")) return "folio";
  if (path.startsWith("/studio/talent")) return "talent";
  return null;
}

const onPath = () => document.cookie.split("; ").includes(`${DEMO_PATH_COOKIE}=1`);
const noop = () => () => undefined;

export function DemoRail() {
  const path = usePathname();
  const t = useTranslations("presentation");
  const [open, setOpen] = useState(false);
  const listId = useId();
  // Re-read the cookie on every navigation (the step route sets it on the response that lands here).
  const active = useSyncExternalStore(noop, onPath, () => false) && !path.startsWith("/presentation") && !path.startsWith("/demo");

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e) => {
      // The deck and the presenter view handle their own messages; hidden tabs never move.
      if (window.location.pathname.startsWith("/presentation") || document.visibilityState !== "visible" || !onPath()) return;
      const m = parseMessage(e.data);
      if (m?.type === "navigate") window.location.assign(m.href);
    };
    return () => ch.close();
  }, []);

  if (!active) return null;
  const taken = lastStep();
  const current = isDemoStep(taken) && stillOn(taken, path) ? taken : stepFor(path);
  const at = current ? RAIL.findIndex((s) => s.slug === current) : -1;
  const next = RAIL[at + 1];
  const label = (s: DemoStepSlug) => t(`demo.steps.${s}.label`);

  return (
    <nav
      aria-label={t("rail.label")}
      // The design builder keeps its actions bottom-right: the rail moves over the canvas, bottom-left, there.
      className={cx(
        "fixed bottom-4 z-[60] hidden flex-col gap-2 text-ui-md lg:flex",
        path.startsWith("/create") ? "left-4 items-start" : "right-4 items-end",
      )}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {open ? (
        <ol id={listId} className="min-w-56 rounded-sm border border-glass-line bg-glass p-1.5 shadow-overlay backdrop-blur-md">
          {RAIL.map((s, i) => (
            <li key={s.slug}>
              <a
                href={`/demo/step/${s.slug}`}
                aria-current={s.slug === current ? "step" : undefined}
                className="flex gap-3 rounded-xs px-3 py-2 text-ink hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-focus aria-[current=step]:text-ink-3"
              >
                <span className="text-ink-3 tabular-nums">{i + 1}</span>
                {label(s.slug)}
              </a>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="flex items-center gap-1 rounded-pill border border-glass-line bg-glass p-1 backdrop-blur-md">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen((o) => !o)}
          className="rounded-pill px-3 py-1.5 text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
        >
          {at >= 0 ? t("rail.progress", { current: at + 1, total: RAIL.length }) : t("rail.label")}
        </button>
        {next ? (
          <a
            href={`/demo/step/${next.slug}`}
            className="rounded-pill bg-surface-inverse px-3 py-1.5 text-ink-inverse focus-visible:outline-2 focus-visible:outline-focus"
          >
            {t("rail.next", { step: label(next.slug) })}
          </a>
        ) : null}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler that signs in; must not be prefetched */}
        <a
          href="/demo/step/back"
          className="rounded-pill px-3 py-1.5 text-ink-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
        >
          {t("rail.back")}
        </a>
      </div>
    </nav>
  );
}
