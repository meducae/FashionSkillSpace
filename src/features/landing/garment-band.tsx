"use client";
/**
 * "Change the cloth." — the landing's interactive 3D garment (redesign §09, copy-v2 §2): the signed-off piece in the
 * real viewer, with library fabrics and the brief's own palette applied to its main part. A local preview only — the
 * piece's history is never touched. The band exists only where it can work: it mounts collapsed and inert once the
 * browser offers WebGL2, opens only when the scene is actually on screen (a canvas, and the stage no longer loading),
 * and removes itself if the scene reports an error — so there are never dead swatches and nothing flashes.
 */
import Link from "next/link";
import { routes } from "@/features/shell/routes";
import { useEffect, useMemo, useRef, useState } from "react";
import { Radio, RadioGroup, Label } from "react-aria-components";
import type { DesignState } from "@/contracts/design-state";
import { fetchVersionDetail } from "@/features/shell/api-client";
import { cx, Frame } from "@/features/shell/editorial";
import { ViewerStage } from "@/features/shell/viewer-stage";
import { buttonStyles } from "@/ui/button-styles";
import { mainFabricGroup, previewWithFabric } from "./fabric-group";

export interface BandFabric {
  id: string;
  name: string;
  thumbnail: string;
}
export interface BandColour {
  hex: string;
  name: string | null;
}

/** The engine renders with three.js's WebGL2 renderer: probe exactly that (a WebGL1-only browser would fail later). */
function hasWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** The band withdraws quietly for visitors, but says why — once — in the console so a missing 3D moment is diagnosable. */
const withdrawal = (reason: string, detail?: string) =>
  `[landing] 3D garment band withdrawn: ${reason}${detail ? ` — ${detail}` : ""}`;

const swatchRing =
  "outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-solid data-focus-visible:outline-focus";

export function GarmentBand({
  versionId,
  fabrics,
  colours,
  title,
  fabricLabel,
  colourLabel,
  openLabel,
  garmentId,
  viewerLabel,
}: {
  versionId: string;
  fabrics: BandFabric[];
  colours: BandColour[];
  title: string;
  fabricLabel: string;
  colourLabel: string;
  openLabel: string;
  /** The library garment under the piece: the builder opens on it with the fabric and colour chosen here. */
  garmentId: string | null;
  viewerLabel: string;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [state, setState] = useState<DesignState | null>(null);
  const [failed, setFailed] = useState(false);
  const [fabric, setFabric] = useState<string | null>(null);
  const [colour, setColour] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const warned = useRef(false);
  const withdraw = (reason: string, detail?: string) => {
    if (!warned.current) {
      warned.current = true;
      console.warn(withdrawal(reason, detail));
    }
    setFailed(true);
  };

  // The stage takes the page's own background (the surface token where the band sits), so the garment floats on the
  // page with its contact shadow instead of sitting in a box. Display only.
  const [pageBg, setPageBg] = useState<string | undefined>(undefined);
  useEffect(() => {
    // A browser capability, known only on the client: decide once on mount whether the band can exist at all.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time capability probe, not derived state
    setSupported(hasWebGL2());
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--a-bg").trim();
    if (/^#[0-9a-f]{6}$/i.test(bg)) setPageBg(bg);
  }, []);

  useEffect(() => {
    if (!supported) return;
    const controller = new AbortController();
    fetchVersionDetail(versionId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.ok && res.data.state) setState(res.data.state);
        else {
          withdraw(
            "version_unavailable",
            res.ok ? "no design state" : res.code,
          );
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        withdraw(
          "version_unavailable",
          error instanceof Error ? error.message : undefined,
        );
      });
    return () => controller.abort();
  }, [supported, versionId]);

  // The main part: the first one the designer styled (e.g. "p0-shell"); the preview changes that part only.
  // The garment's main fabric (body, front panel… in one cloth): a pick dresses the whole group, trims stay.
  const group = useMemo(() => (state ? mainFabricGroup(state.parts) : []), [state]);
  const preview = useMemo(() => (state ? previewWithFabric(state, group, fabric, colour) : null), [state, group, fabric, colour]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || ready) return;
    const check = () => {
      if (
        el.querySelector("canvas") &&
        !el.querySelector("[role=status], [role=alert]")
      )
        setReady(true);
    };
    const observer = new MutationObserver(check);
    observer.observe(el, { childList: true, subtree: true });
    check();
    return () => observer.disconnect();
  }, [preview, ready]);

  if (!supported || failed || !preview || group.length === 0) return null;

  return (
    <section
      aria-labelledby="garment-title"
      aria-hidden={ready ? undefined : true}
      inert={!ready}
      className={cx(
        "grid transition-[grid-template-rows] duration-700 ease-atelier-out motion-reduce:transition-none",
        ready ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <Frame className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-10 py-20 lg:grid-cols-12 lg:items-center lg:py-28">
          <div
            ref={stageRef}
            role="region"
            aria-label={viewerLabel}
            className="relative aspect-square w-full overflow-hidden rounded-none lg:col-span-7"
          >
            <ViewerStage
              state={preview}
              background={pageBg}
              className="absolute inset-0"
              onError={(e) => {
                withdraw(e.code, e.detail ?? e.message);
              }}
            />
          </div>
          <div className="flex flex-col gap-10 lg:col-span-4 lg:col-start-9">
            <h2
              id="garment-title"
              className="font-display text-display-md font-bold text-balance hyphens-manual xl:text-display-lg"
            >
              {title}
            </h2>
            {fabrics.length > 0 ? (
              <RadioGroup
                value={fabric ?? ""}
                onChange={(v) => setFabric(v || null)}
                className="flex flex-col gap-3"
              >
                <Label className="text-ui-md text-ink-2">{fabricLabel}</Label>
                <div className="grid grid-cols-3 gap-x-4 gap-y-5">
                  {fabrics.map((f) => (
                    <Radio
                      key={f.id}
                      value={f.id}
                      aria-label={f.name}
                      className={cx(
                        "group flex w-full flex-col items-center gap-2 rounded-control",
                        swatchRing,
                      )}
                    >
                      {({ isSelected }) => (
                        <>
                          <span
                            className={cx(
                              "block size-14 overflow-hidden rounded-control bg-surface-2 bg-[length:180%] bg-[position:50%_40%] bg-no-repeat transition-shadow",
                              isSelected
                                ? "ring-2 ring-focus ring-offset-2 ring-offset-bg"
                                : "ring-1 ring-line group-hover:ring-line-strong",
                            )}
                            style={{ backgroundImage: `url(${f.thumbnail})` }}
                          />
                          <span
                            className={cx(
                              "line-clamp-2 text-center text-ui-xs leading-tight",
                              isSelected ? "text-ink" : "text-ink-2",
                            )}
                          >
                            {f.name}
                          </span>
                        </>
                      )}
                    </Radio>
                  ))}
                </div>
              </RadioGroup>
            ) : null}
            {colours.length > 0 ? (
              <RadioGroup
                value={colour ?? ""}
                onChange={(v) => setColour(v || null)}
                className="flex flex-col gap-3"
              >
                <Label className="text-ui-md text-ink-2">{colourLabel}</Label>
                <div className="flex flex-wrap gap-3">
                  {colours.map((c) => (
                    <Radio
                      key={c.hex}
                      value={c.hex}
                      aria-label={c.name ?? c.hex}
                      className={cx("rounded-control", swatchRing)}
                    >
                      {({ isSelected }) => (
                        <span
                          className={cx(
                            "block size-9 rounded-control transition-shadow",
                            isSelected
                              ? "ring-2 ring-ink ring-offset-2 ring-offset-bg"
                              : "ring-1 ring-line",
                          )}
                          style={{ backgroundColor: c.hex }}
                        />
                      )}
                    </Radio>
                  ))}
                </div>
              </RadioGroup>
            ) : null}
            <div>
              <Link
                href={
                  garmentId
                    ? routes.createFrom({
                        garment: garmentId,
                        fabric: fabric ?? undefined,
                        colour: colour ? colour.replace(/^#/, "") : undefined,
                      })
                    : routes.create
                }
                className={buttonStyles({ variant: "secondary", size: "lg" })}
              >
                {openLabel}
              </Link>
            </div>
          </div>
        </Frame>
      </div>
    </section>
  );
}
