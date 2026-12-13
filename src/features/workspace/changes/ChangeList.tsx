"use client";
/**
 * The deterministic change list in human terms: per garment part / accessory / presentation, each field with
 * before → after shown as fabric and colour chips. Used by compare, save version, conflicts and the review page.
 */
import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { useDates } from "../ui/dates";
import { cx } from "@/ui/cx";
import { Swatch } from "../ui/Swatch";
import { countItems, noteFromChanges, summarizeChanges, type ChangeField, type ChangeGroup, type ValueView } from "./describe";
import { useSpecText } from "@/features/garment-editor/text";

function Value({ value, field }: { value: ValueView; field: ChangeField }) {
  const t = useTranslations("workspace");
  const dates = useDates();
  const spec = useSpecText();
  switch (value.type) {
    case "spec":
      return <span>{spec.valueText(value.path, value.value)}</span>;
    case "colour":
      return (
        <span className="inline-flex items-center gap-1.5">
          <Swatch color={value.hex} size={14} />
          {value.name ? <span>{value.name}</span> : <span className="font-mono">{value.hex.toUpperCase()}</span>}
        </span>
      );
    case "fabric":
      return (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Swatch thumbnail={value.thumbnail} size={14} />
          <span className="truncate">{value.name}</span>
        </span>
      );
    case "percent":
      return <span className="font-mono">{dates.number(value.value, { style: "percent" })}</span>;
    case "factor":
      return <span className="font-mono">×{dates.number(value.value, { maximumFractionDigits: 2 })}</span>;
    case "boolean":
      return <span>{field === "visible" ? (value.value ? t("changes.shown") : t("changes.hidden")) : value.value ? t("changes.on") : t("changes.off")}</span>;
    case "pattern":
      return (
        <span className="font-mono">
          {t("changes.patternValue", {
            scale: dates.number(value.value.scale, { maximumFractionDigits: 2 }),
            rotation: Math.round(value.value.rotation),
            u: dates.number(value.value.offset[0], { maximumFractionDigits: 2 }),
            v: dates.number(value.value.offset[1], { maximumFractionDigits: 2 }),
          })}
        </span>
      );
    case "environment":
      return <span>{t(`environment.${value.preset}` as never)}</span>;
    case "asset":
      return <span className="truncate">{value.name}</span>;
    case "placement":
    case "camera":
      return <span>{t("changes.adjusted")}</span>;
    case "unset":
      return <span className="text-ink-3">{field === "material" ? t("changes.authoredFabric") : t("changes.default")}</span>;
  }
}

function SpecLabel({ path }: { path: string }) {
  const spec = useSpecText();
  return <>{spec.pathLabel(path)}</>;
}

export function ChangeList({
  groups,
  onSubject,
  dense = false,
  className,
}: {
  groups: ChangeGroup[];
  onSubject?: (group: ChangeGroup) => void;
  dense?: boolean;
  className?: string;
}) {
  const t = useTranslations("workspace");
  if (groups.length === 0) return <p className={cx("text-ui-sm text-ink-3", className)}>{t("changes.none")}</p>;
  return (
    <div className={cx("flex flex-col", dense ? "gap-2" : "gap-3", className)}>
      {groups.map((g) => {
        const subject = g.subjectName ?? t(`changes.scope.${g.scope}`);
        return (
          <section key={g.key} aria-label={subject} className="flex flex-col gap-1">
            {onSubject && g.scope === "part" ? (
              <button
                type="button"
                onClick={() => onSubject(g)}
                className="w-fit text-left text-ui-sm font-medium text-ink underline-offset-2 hover:underline"
              >
                {subject}
              </button>
            ) : (
              <h4 className="text-ui-sm font-medium text-ink">{subject}</h4>
            )}
            <dl className="grid grid-cols-[minmax(5.5rem,auto)_1fr] gap-x-3 gap-y-1 text-ui-sm">
              {g.items.map((item) => (
                <div key={item.key} className="contents">
                  <dt className="truncate text-ink-3">
                    {item.field === "spec" ? (
                      <SpecLabel path={item.qualifier ?? ""} />
                    ) : (
                      <>
                        {item.qualifier ? `${item.qualifier} · ` : ""}
                        {t(`changes.field.${item.field}`)}
                      </>
                    )}
                  </dt>
                  <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-ink-2">
                    {item.field === "added" || item.field === "removed" ? (
                      <span className={item.field === "added" ? "text-ink" : "text-ink-3 line-through"}>
                        <Value value={item.field === "added" ? item.to : item.from} field={item.field} />
                      </span>
                    ) : (
                      <>
                        <span className="text-ink-3">
                          <Value value={item.from} field={item.field} />
                        </span>
                        <span aria-hidden className="text-ink-3">→</span>
                        <span className="text-ink">
                          <Value value={item.to} field={item.field} />
                        </span>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}

/** Plain-text summary of a change list in the viewer's language (credits, design-note drafts). */
/** A change value in words ("Brick terracotta", "Wool bouclé", "80%"), shared by the summaries below. */
function useValueText() {
  const t = useTranslations("workspace");
  const dates = useDates();
  const spec = useSpecText();
  return useCallback(
    (v: ValueView): string => {
      switch (v.type) {
        case "colour":
          return v.name ?? v.hex.toUpperCase();
        case "fabric":
          return v.name;
        case "percent":
          return dates.number(v.value, { style: "percent" });
        case "factor":
          return `×${dates.number(v.value, { maximumFractionDigits: 2 })}`;
        case "boolean":
          return v.value ? t("changes.on") : t("changes.off");
        case "environment":
          return t(`environment.${v.preset}` as never);
        case "asset":
          return v.name;
        case "pattern":
          return t("changes.patternValue", {
            scale: dates.number(v.value.scale, { maximumFractionDigits: 2 }),
            rotation: Math.round(v.value.rotation),
            u: dates.number(v.value.offset[0], { maximumFractionDigits: 2 }),
            v: dates.number(v.value.offset[1], { maximumFractionDigits: 2 }),
          });
        case "unset":
          return t("changes.default");
        case "spec":
          return spec.valueText(v.path, v.value);
        default:
          return t("changes.adjusted");
      }
    },
    [t, dates, spec],
  );
}

export function useChangeSummary() {
  const t = useTranslations("workspace");
  const value = useValueText();
  const spec = useSpecText();
  return useCallback(
    (groups: ChangeGroup[], max?: number) =>
      summarizeChanges(
        groups,
        {
          field: (f) => t(`changes.field.${f}`).toLocaleLowerCase(),
          scope: (s) => t(`changes.scope.${s}`),
          value: (v) => (v.type === "unset" || v.type === "placement" || v.type === "camera" ? value(v).toLocaleLowerCase() : value(v)),
          specLabel: (path) => spec.pathLabel(path).toLocaleLowerCase(),
          join: (subject, parts) => `${subject}: ${parts.join(", ")}`,
          arrow: "→",
          separator: "; ",
        },
        max,
      ),
    [t, value, spec],
  );
}

/** The default design note: "Collar: Concrete sand → Brick terracotta; Buttons: Ochre → Mosaic teal" (UX v3). */
export function useNoteSummary() {
  const t = useTranslations("workspace");
  const value = useValueText();
  const spec = useSpecText();
  return useCallback(
    (groups: ChangeGroup[]) =>
      noteFromChanges(groups, {
        subject: (g) => g.subjectName ?? t(`changes.scope.${g.scope}`),
        specLabel: (path) => spec.pathLabel(path),
        field: (f) => t(`changes.field.${f}`),
        value,
        item: (part, from, to) => t("save.summaryItem", { part, from, to }),
        itemField: (part, field, from, to) => t("save.summaryItemField", { part, field, from, to }),
        more: (count) => t("save.summaryMore", { count }),
      }),
    [t, value, spec],
  );
}

export { countItems };
