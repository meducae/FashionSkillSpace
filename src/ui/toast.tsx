"use client";
/**
 * Toasts — brief confirmations of real events ("V12 saved", "Sign-off requested").
 *   toast("Saved")                                   neutral, 5 s
 *   toast.success("V12 saved")                       5 s
 *   toast.error("Upload failed", { description })    stays until dismissed
 *   toast({ title, action: { label: "Undo", onAction } })   8 s
 * <Toaster /> is mounted once in src/app/providers.tsx (lead). Toasts render on the dark atelier surface so
 * they separate from both paper and workspace. F6 jumps to the region; each toast has a dismiss button.
 * Never toast a result that did not happen; never toast instead of showing an inline error on a field.
 */
import { useTranslations } from "next-intl";
import {
  Button,
  Text,
  UNSTABLE_Toast as RACToast,
  UNSTABLE_ToastContent as RACToastContent,
  UNSTABLE_ToastQueue as ToastQueue,
  UNSTABLE_ToastRegion as RACToastRegion,
} from "react-aria-components";
import { useEffect, useId, useSyncExternalStore } from "react";
import { cx } from "./cx";
import { Glyph, type GlyphName } from "./glyphs";

export type ToastTone = "neutral" | "success" | "danger" | "ai";

export interface ToastContentData {
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; onAction: () => void };
}

export interface ToastOptions {
  description?: string;
  tone?: ToastTone;
  action?: { label: string; onAction: () => void };
  /** ms; `null` keeps the toast until dismissed. Defaults: 5000, 8000 with an action, persistent for danger. */
  timeout?: number | null;
  onClose?: () => void;
}

/** The single client-side queue. */
export const toastQueue = new ToastQueue<ToastContentData>({ maxVisibleToasts: 4 });

function add(title: string, opts: ToastOptions = {}): string {
  const tone = opts.tone ?? "neutral";
  const timeout =
    opts.timeout !== undefined ? opts.timeout : tone === "danger" ? null : opts.action ? 8000 : 5000;
  return toastQueue.add(
    { title, description: opts.description, tone, action: opts.action },
    { timeout: timeout ?? undefined, onClose: opts.onClose },
  );
}

type ToastFn = {
  (title: string, opts?: ToastOptions): string;
  (opts: ToastOptions & { title: string }): string;
  success: (title: string, opts?: Omit<ToastOptions, "tone">) => string;
  error: (title: string, opts?: Omit<ToastOptions, "tone">) => string;
  dismiss: (key: string) => void;
};

export const toast: ToastFn = Object.assign(
  (a: string | (ToastOptions & { title: string }), b?: ToastOptions) =>
    typeof a === "string" ? add(a, b) : add(a.title, a),
  {
    success: (title: string, opts?: Omit<ToastOptions, "tone">) => add(title, { ...opts, tone: "success" }),
    error: (title: string, opts?: Omit<ToastOptions, "tone">) => add(title, { ...opts, tone: "danger" }),
    dismiss: (key: string) => toastQueue.close(key),
  },
) as ToastFn;

const TONE_GLYPH: Record<ToastTone, GlyphName | null> = {
  neutral: null,
  success: "success",
  danger: "error",
  ai: "ai",
};
const TONE_CLASS: Record<ToastTone, string> = {
  neutral: "text-ink-2",
  success: "text-success",
  danger: "text-danger",
  ai: "text-ai",
};

/*
 * Only one <Toaster> renders the queue: the first mounted instance wins, later ones render nothing.
 * (The app mounts one in providers; the style guide can mount its own without double toasts.)
 */
const owners: string[] = [];
const ownerListeners = new Set<() => void>();
const subscribeOwners = (fn: () => void) => {
  ownerListeners.add(fn);
  return () => ownerListeners.delete(fn);
};
const notifyOwners = () => ownerListeners.forEach((fn) => fn());

function useIsPrimaryToaster(id: string) {
  useEffect(() => {
    owners.push(id);
    notifyOwners();
    return () => {
      owners.splice(owners.indexOf(id), 1);
      notifyOwners();
    };
  }, [id]);
  return useSyncExternalStore(
    subscribeOwners,
    () => owners[0] === id,
    () => false,
  );
}

export interface ToasterProps {
  placement?: "bottom-end" | "bottom" | "top-end";
}

export function Toaster({ placement = "bottom-end" }: ToasterProps) {
  const t = useTranslations("ui.toast");
  const isPrimary = useIsPrimaryToaster(useId());
  if (!isPrimary) return null;
  return (
    <RACToastRegion
      queue={toastQueue}
      aria-label={t("region")}
      data-surface="atelier"
      data-density="workspace"
      data-placement={placement}
      className={cx(
        "ui-toaster fixed z-[60] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2 outline-hidden",
        placement === "bottom-end" && "right-4 bottom-4",
        placement === "bottom" && "bottom-4 left-1/2 -translate-x-1/2",
        placement === "top-end" && "top-4 right-4",
        "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-4 data-focus-visible:outline-focus",
      )}
    >
      {({ toast: queued }) => {
        const c = queued.content;
        const glyph = TONE_GLYPH[c.tone];
        return (
          <RACToast
            toast={queued}
            className={cx(
              "flex items-start gap-2.5 rounded-(--ui-r-popover) bg-surface-2 py-3 pr-2.5 pl-3.5 font-text text-ink ring-1 ring-[color:var(--ui-overlay-ring)] shadow-[var(--ui-shadow-float)] outline-hidden",
              "animate-[ui-toast-in_var(--a-dur-2)_var(--a-ease-out)]",
              "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
            )}
          >
            {glyph ? <Glyph name={glyph} className={cx("mt-px size-4 shrink-0", TONE_CLASS[c.tone])} /> : null}
            <RACToastContent className="flex min-w-0 flex-1 flex-col gap-0.5 py-px">
              <Text slot="title" className="text-(length:--ui-fs-md) leading-snug font-medium text-ink">
                {c.title}
              </Text>
              {c.description ? (
                <Text slot="description" className="text-(length:--ui-fs-sm) leading-snug text-ink-2">
                  {c.description}
                </Text>
              ) : null}
            </RACToastContent>
            {c.action ? (
              <Button
                onPress={() => {
                  c.action?.onAction();
                  toastQueue.close(queued.key);
                }}
                className="h-7 shrink-0 cursor-default rounded-pill px-2.5 text-(length:--ui-fs-sm) font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-(--a-dur-1) data-hovered:bg-(color:--ui-wash) data-hovered:decoration-ink"
              >
                {c.action.label}
              </Button>
            ) : null}
            <Button
              slot="close"
              aria-label={t("dismiss")}
              className="flex size-7 shrink-0 cursor-default items-center justify-center rounded-pill text-ink-3 transition-colors duration-(--a-dur-1) data-hovered:bg-(color:--ui-wash) data-hovered:text-ink"
            >
              <Glyph name="close" className="size-3.5" />
            </Button>
          </RACToast>
        );
      }}
    </RACToastRegion>
  );
}
