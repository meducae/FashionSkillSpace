"use client";
/**
 * The Creative Director's composer: a soft, expandable multimodal prompt. Its attachments are the run's real
 * context — the version's rendered views (sent as images), the part selected in the viewport (the review's focus)
 * and the project's brief. Each can be removed and added back; what the chips show is exactly what is sent.
 * ⌘/Ctrl+Enter sends. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import type { StandardView } from "@/contracts/design-state";
import { Icon, type IconName } from "@/icons";
import { Button, IconButton, cx, formatShortcut, nativeFocusRing, usePlatform } from "@/ui";

export interface CdComposerProps {
  versionNumber: number;
  /** Rendered views of the version (available, whether or not attached). */
  views: { view: StandardView; url: string }[];
  withViews: boolean;
  onToggleViews: () => void;
  /** The part selected in the viewport (attached as the focus), or null. */
  part: { id: string; name: string } | null;
  onRemovePart: () => void;
  /** The project's brief (available, whether or not attached), or null when the project has none. */
  brief: { title: string; house: string } | null;
  withBrief: boolean;
  onToggleBrief: () => void;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  pending: boolean;
  disabled: boolean;
  /** The context preview is still loading (chips for renders/brief not known yet). */
  loading?: boolean;
  /** Shown under the composer (e.g. "save to include your latest changes"). */
  footnote?: ReactNode;
  className?: string;
}

const MAX_LINES = 6;

function Chip({ icon, children, onRemove, removeLabel }: { icon?: IconName; children: ReactNode; onRemove: () => void; removeLabel: string }) {
  return (
    <li className="flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-control bg-surface-2 py-0.5 pr-0.5 pl-2 text-(length:--ui-fs-xs) text-ink">
      {icon ? <Icon name={icon} size={12} className="shrink-0 text-ink-3" /> : null}
      <span className="flex min-w-0 items-center gap-1.5 truncate">{children}</span>
      <IconButton size="xs" label={removeLabel} icon={<Icon name="close" size={12} />} onPress={onRemove} />
    </li>
  );
}

export function CdComposer(props: CdComposerProps) {
  const { versionNumber, views, withViews, part, brief, withBrief, value, onChange, onSubmit, pending, disabled, loading, footnote, className } = props;
  const t = useTranslations("ai.cd.composer");
  const platform = usePlatform();
  const shortcut = formatShortcut("Mod+Enter", platform);
  const area = useRef<HTMLTextAreaElement>(null);

  // Grow with the text up to MAX_LINES, then scroll.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    const line = parseFloat(getComputedStyle(el).lineHeight) || 18;
    el.style.height = `${Math.min(el.scrollHeight, line * MAX_LINES + 8)}px`;
  }, [value]);

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !disabled && !pending) {
      e.preventDefault();
      onSubmit();
    }
  }

  const attached: ReactNode[] = [];
  const addable: ReactNode[] = [];
  if (views.length) {
    if (withViews)
      attached.push(
        <Chip key="views" onRemove={props.onToggleViews} removeLabel={t("removeViews")}>
          <span aria-hidden className="flex shrink-0 -space-x-1.5">
            {views.slice(0, 3).map((v) => (
              // Version renders are content (the garment itself), not decoration.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={v.view}
                src={v.url}
                alt=""
                width={20}
                height={20}
                loading="lazy"
                className="size-5 rounded-mark bg-(color:--a-viewport) object-cover ring-2 ring-surface-2"
              />
            ))}
          </span>
          <span className="truncate">{t("views", { count: views.length, number: versionNumber })}</span>
        </Chip>,
      );
    else
      addable.push(
        <Button key="views" size="xs" variant="quiet" icon={<Icon name="plus" size={12} />} onPress={props.onToggleViews}>
          {t("addViews")}
        </Button>,
      );
  }
  if (part)
    attached.push(
      <Chip key="part" icon="frame" onRemove={props.onRemovePart} removeLabel={t("removePart", { name: part.name })}>
        <span className="truncate">{part.name}</span>
      </Chip>,
    );
  if (brief) {
    if (withBrief)
      attached.push(
        <Chip key="brief" icon="brief" onRemove={props.onToggleBrief} removeLabel={t("removeBrief")}>
          <span className="truncate" title={brief.house}>
            {brief.title}
          </span>
        </Chip>,
      );
    else
      addable.push(
        <Button key="brief" size="xs" variant="quiet" icon={<Icon name="plus" size={12} />} onPress={props.onToggleBrief}>
          {t("addBrief")}
        </Button>,
      );
  }

  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <div
        className={cx(
          "flex flex-col gap-2 rounded-composer bg-surface p-2.5 shadow-float ring-1 ring-line transition-shadow duration-(--a-dur-2) ease-atelier-out",
          "focus-within:ring-2 focus-within:ring-focus",
          disabled && "opacity-60",
        )}
      >
        {attached.length || loading ? (
          <ul aria-label={t("attachments")} className="m-0 flex list-none flex-wrap gap-1 p-0">
            {attached}
            {loading && !attached.length ? <li className="h-7 w-28 animate-pulse rounded-control bg-surface-2 motion-reduce:animate-none" /> : null}
          </ul>
        ) : null}
        <textarea
          ref={area}
          rows={1}
          value={value}
          maxLength={400}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t("label")}
          placeholder={t("placeholder")}
          className="min-h-9 w-full resize-none border-0 bg-transparent px-1.5 py-1 text-(length:--ui-fs-md) leading-snug text-ink outline-none placeholder:text-ink-3"
        />
        <div className="flex items-center gap-1.5">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-0.5">{addable}</div>
          <span aria-hidden className="hidden font-mono text-(length:--ui-fs-xs) text-ink-3 sm:inline">
            {shortcut.text}
          </span>
          <Button
            variant="primary"
            size="sm"
            icon={<Icon name="ai" />}
            onPress={onSubmit}
            isPending={pending}
            isDisabled={disabled}
            aria-keyshortcuts={platform === "mac" ? "Meta+Enter" : "Control+Enter"}
            // The native :focus-visible ring applies on the keyboard focus itself, not after React commits (QA-032).
            className={nativeFocusRing}
          >
            {t("send", { number: versionNumber })}
          </Button>
        </div>
      </div>
      {footnote}
    </div>
  );
}
