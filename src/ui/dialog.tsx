"use client";
/**
 * Dialog · Modal · Sheet · AlertDialog.
 *   <DialogTrigger><Button>Request sign-off</Button>
 *     <Modal><Dialog title="Request sign-off" footer={<>…</>}>…</Dialog></Modal>
 *   </DialogTrigger>
 *   <Sheet side="end"> — a side panel over the page (history, settings); same Dialog inside.
 *   <AlertDialog> — a destructive or irreversible confirmation; its own Modal, role="alertdialog".
 * All are surface-aware and animate in 180 ms (sheets 280 ms); Esc and the close button dismiss.
 */
import { useTranslations } from "next-intl";
import {
  Dialog as RACDialog,
  DialogTrigger as RACDialogTrigger,
  Heading,
  Modal as RACModal,
  ModalOverlay,
  type DialogProps as RACDialogProps,
  type DialogTriggerProps,
  type ModalOverlayProps,
} from "react-aria-components";
import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { Glyph } from "./glyphs";
import { IconButton } from "./icon-button";
import { useSurface, useSurfaceAttributes } from "./surface";

/** Dialog titles: the display face at 600 (design-system v2), sized by density. */
function useTitleClass() {
  const { density } = useSurface();
  return density === "workspace"
    ? "font-display text-(length:--ui-fs-lg) leading-snug font-semibold"
    : "font-display text-display-xs font-semibold";
}

export function DialogTrigger(props: DialogTriggerProps) {
  return <RACDialogTrigger {...props} />;
}

const backdrop =
  "fixed inset-0 z-50 bg-scrim " +
  "data-entering:animate-[ui-fade-in_var(--a-dur-2)_var(--a-ease-out)] data-exiting:animate-[ui-fade-out_var(--a-dur-1)_var(--a-ease-out)]";

export interface ModalProps extends Omit<ModalOverlayProps, "className"> {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const MODAL_W = { sm: "max-w-[400px]", md: "max-w-[560px]", lg: "max-w-[800px]" } as const;

export function Modal({ size = "md", className, isDismissable = true, ...props }: ModalProps) {
  const surface = useSurfaceAttributes();
  return (
    <ModalOverlay
      {...props}
      {...surface}
      isDismissable={isDismissable}
      className={cx(backdrop, "flex items-start justify-center overflow-y-auto p-4 pt-[12vh]")}
    >
      <RACModal
        className={cx(
          "w-full overflow-hidden rounded-(--ui-r-dialog) bg-(color:--ui-overlay-bg) text-ink ring-1 ring-[color:var(--ui-overlay-ring)] shadow-overlay outline-hidden",
          "data-entering:animate-[ui-dialog-in_var(--a-dur-2)_var(--a-ease-out)] data-exiting:animate-[ui-dialog-out_var(--a-dur-1)_var(--a-ease-out)]",
          MODAL_W[size],
          className,
        )}
      >
        {props.children}
      </RACModal>
    </ModalOverlay>
  );
}

export interface SheetProps extends Omit<ModalOverlayProps, "className"> {
  /** "end" = right in LTR. */
  side?: "start" | "end";
  width?: number;
  className?: string;
}

export function Sheet({ side = "end", width = 420, className, isDismissable = true, ...props }: SheetProps) {
  const surface = useSurfaceAttributes();
  return (
    <ModalOverlay {...props} {...surface} isDismissable={isDismissable} className={cx(backdrop, "flex p-2")}>
      <RACModal
        style={{ width: `min(${width}px, calc(100vw - 16px))` }}
        className={cx(
          "flex h-full flex-col overflow-hidden rounded-(--ui-r-surface) bg-(color:--ui-overlay-bg) text-ink ring-1 ring-[color:var(--ui-overlay-ring)] shadow-overlay outline-hidden",
          side === "end"
            ? "ml-auto data-entering:animate-[ui-sheet-in-end_var(--a-dur-3)_var(--a-ease-out)] data-exiting:animate-[ui-sheet-out-end_var(--a-dur-2)_var(--a-ease-in-out)]"
            : "mr-auto data-entering:animate-[ui-sheet-in-start_var(--a-dur-3)_var(--a-ease-out)] data-exiting:animate-[ui-sheet-out-start_var(--a-dur-2)_var(--a-ease-in-out)]",
          className,
        )}
      >
        {props.children}
      </RACModal>
    </ModalOverlay>
  );
}

export interface DialogProps extends Omit<RACDialogProps, "children"> {
  title?: ReactNode;
  /** Short context under the title. */
  description?: ReactNode;
  /** Action row, right-aligned (put the primary action last). */
  footer?: ReactNode;
  /** Hide the close button (e.g. a dialog that must be answered). */
  hideClose?: boolean;
  children?: ReactNode | ((opts: { close: () => void }) => ReactNode);
}

export function Dialog({ title, description, footer, hideClose = false, children, className, ...props }: DialogProps) {
  const t = useTranslations("ui");
  const titleClass = useTitleClass();
  return (
    <RACDialog
      {...props}
      className={cx("relative flex max-h-full min-h-0 flex-col font-text outline-hidden", className)}
    >
      {({ close }) => (
        <>
          {title || !hideClose ? (
            <div className="flex shrink-0 items-start gap-3 px-6 pt-5 pb-1">
              <div className="min-w-0 flex-1">
                {title ? (
                  <Heading slot="title" className={cx("m-0 text-ink", titleClass)}>
                    {title}
                  </Heading>
                ) : null}
                {description ? <p className="m-0 mt-0.5 text-(length:--ui-fs-sm) text-ink-3">{description}</p> : null}
              </div>
              {!hideClose ? (
                <IconButton
                  label={t("close")}
                  icon={<Glyph name="close" />}
                  size="sm"
                  onPress={close}
                  className="-mt-0.5 -mr-2 pointer-coarse:size-11"
                />
              ) : null}
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-(length:--ui-fs-md) text-ink-2">
            {typeof children === "function" ? children({ close }) : children}
          </div>
          {footer ? (
            <div className="flex shrink-0 items-center justify-end gap-2 px-6 pt-2 pb-5">{footer}</div>
          ) : null}
        </>
      )}
    </RACDialog>
  );
}

export interface AlertDialogProps {
  title: ReactNode;
  description?: ReactNode;
  /** Label of the confirming action — name the consequence ("Delete alternative"), not "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "neutral";
  /** Called on confirm. Return a promise to keep the dialog open (pending) until it settles. */
  onConfirm: () => void | Promise<unknown>;
  isPending?: boolean;
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  children?: ReactNode;
}

export function AlertDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  onConfirm,
  isPending,
  isOpen,
  defaultOpen,
  onOpenChange,
  children,
}: AlertDialogProps) {
  const t = useTranslations("ui");
  const [busy, setBusy] = useState(false);
  const titleClass = useTitleClass();
  const pending = isPending || busy;
  return (
    <Modal
      size="sm"
      isOpen={isOpen}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      isDismissable={!pending}
      isKeyboardDismissDisabled={pending}
    >
      <RACDialog role="alertdialog" className="flex flex-col font-text outline-hidden">
        {({ close }) => (
          <>
            <div className="px-6 pt-6 pb-4">
              <Heading slot="title" className={cx("m-0 text-ink", titleClass)}>
                {title}
              </Heading>
              {description ? <p className="m-0 mt-2 text-(length:--ui-fs-md) leading-normal text-ink-2">{description}</p> : null}
              {children}
            </div>
            <div className="flex items-center justify-end gap-2 px-6 pt-1 pb-5">
              <Button variant="quiet" size="sm" onPress={close} isDisabled={pending}>
                {cancelLabel ?? t("cancel")}
              </Button>
              <Button
                variant={tone === "danger" ? "danger-strong" : "primary"}
                size="sm"
                isPending={pending}
                autoFocus={tone !== "danger"}
                onPress={async () => {
                  const result = onConfirm();
                  if (result && typeof (result as Promise<unknown>).then === "function") {
                    setBusy(true);
                    try {
                      await result;
                      close();
                    } catch {
                      // keep the dialog open; the caller reports the error (toast / inline)
                    } finally {
                      setBusy(false);
                    }
                  } else {
                    close();
                  }
                }}
              >
                {confirmLabel}
              </Button>
            </div>
          </>
        )}
      </RACDialog>
    </Modal>
  );
}
