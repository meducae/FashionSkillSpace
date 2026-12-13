"use client";
/**
 * DemoDataBadge — the ONE sample-data marker (D-019, design-system v2). Required wherever a seeded (`isSeed`) record
 * shows, but quiet: the word "Demo" (common.demoShort) inline in the metadata line, the same size as that line,
 * ink-3, sentence case, no border, fill or badge. It is a button: on hover/focus it underlines in line-strong; on press
 * it opens a popover explaining what the sample data is (common.demoExplain). Accessible name: common.demoData
 * ("Demo data", which contains the visible word, WCAG 2.5.3).
 */
import { useTranslations } from "next-intl";
import { Button, Dialog, DialogTrigger } from "react-aria-components";
import { cx } from "./cx";
import { Popover } from "./popover";

export function DemoDataBadge({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <DialogTrigger>
      <Button
        aria-label={t("demoData")}
        className={cx(
          "inline cursor-default rounded-(--ui-r-control) bg-transparent px-0 py-1 align-baseline leading-[inherit] text-ink-3",
          "underline decoration-transparent decoration-1 underline-offset-[0.2em]",
          "transition-[text-decoration-color,color] duration-(--a-dur-1) ease-atelier-out",
          "data-hovered:text-ink-2 data-hovered:decoration-line-strong data-focus-visible:decoration-line-strong data-pressed:text-ink-2",
          className,
        )}
      >
        {t("demoShort")}
      </Button>
      <Popover placement="bottom start" className="max-w-72 p-3.5">
        <Dialog aria-label={t("demoData")} className="text-(length:--ui-fs-sm) leading-snug text-ink-2 outline-hidden">
          {t("demoExplain")}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
