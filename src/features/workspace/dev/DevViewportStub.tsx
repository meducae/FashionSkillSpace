"use client";
/**
 * DEV STUB — stands in for `AtelierViewport` (codex-engine) until the real engine lands; delete it then.
 * Implements the contract in src/contracts/viewport.ts minimally: parts as swatch tiles coloured from the design
 * state, click-to-select, annotate mode places pins, numbered pins, compare split/toggle, preview highlight,
 * captureViews renders real PNGs (so the save-version upload path is exercised), exportGLB rejects honestly.
 * Visible label: "Dev viewport stub" — never shipped as the product viewport.
 */
import { useEffect, useMemo, useRef } from "react";
import type { CameraPose, DesignState, StandardView } from "@/contracts/design-state";
import type { AnnotationAnchor, AtelierViewportProps, CapturedView, ViewportApi } from "@/contracts/viewport";

const POSE: CameraPose = { position: [0, 1.2, 3], target: [0, 1, 0], fov: 35 };

interface Tile {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  material: string | null;
}

function tilesFor(state: DesignState, props: AtelierViewportProps): Tile[] {
  const parts = props.manifest?.parts ?? Object.keys(state.parts).map((id, i) => ({ id, name: id, materialIndex: i, baseColor: null }));
  return parts.map((p) => {
    const o = state.parts[p.id] ?? {};
    return {
      id: p.id,
      name: p.name || p.id,
      color: o.color ?? p.baseColor ?? "#8a857c",
      visible: o.visible !== false,
      material: o.material ?? null,
    };
  });
}

function grid(n: number) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  return { cols, rows: Math.max(1, Math.ceil(n / cols)) };
}

function Scene({
  state,
  props,
  highlight,
  clip,
}: {
  state: DesignState;
  props: AtelierViewportProps;
  highlight: Set<string>;
  clip?: "left" | "right";
}) {
  const tiles = tilesFor(state, props);
  const { cols, rows } = grid(tiles.length);
  const w = 100 / cols;
  const h = 100 / rows;
  return (
    <g clipPath={clip ? `url(#stub-clip-${clip})` : undefined}>
      <rect x={0} y={0} width={100} height={100} fill={state.presentation.background} />
      {tiles.map((t, i) => {
        const x = (i % cols) * w;
        const y = Math.floor(i / cols) * h;
        const selected = props.selectedPartId === t.id;
        return (
          <g
            key={t.id}
            onPointerEnter={() => props.onHoverPart?.(t.id)}
            onPointerLeave={() => props.onHoverPart?.(null)}
            style={{ cursor: props.mode === "annotate" ? "crosshair" : "pointer" }}
            data-part={t.id}
          >
            <rect
              x={x + 2}
              y={y + 2}
              width={w - 4}
              height={h - 4}
              fill={t.visible ? t.color : "none"}
              stroke={selected ? "var(--a-selection)" : highlight.has(t.id) ? "var(--a-ai)" : "rgb(0 0 0 / 0.25)"}
              strokeWidth={selected || highlight.has(t.id) ? 0.8 : 0.2}
              strokeDasharray={t.visible ? undefined : "1 1"}
            />
            <text x={x + 4} y={y + h - 5} fontSize={2.4} fill="rgb(255 255 255 / 0.85)" style={{ pointerEvents: "none" }}>
              {t.name}
              {t.material ? ` · ${t.material}` : ""}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function renderPng(state: DesignState, props: AtelierViewportProps, size: number, view: StandardView): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = state.presentation.background;
  ctx.fillRect(0, 0, size, size);
  const tiles = tilesFor(state, props);
  const { cols, rows } = grid(tiles.length);
  const w = size / cols;
  const h = size / rows;
  tiles.forEach((t, i) => {
    if (!t.visible) return;
    ctx.fillStyle = t.color;
    ctx.fillRect((i % cols) * w + 6, Math.floor(i / cols) * h + 6, w - 12, h - 12);
  });
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.font = `${Math.round(size / 28)}px monospace`;
  ctx.fillText(`DEV STUB · ${view}`, 12, size - 14);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("capture failed"))), "image/png"),
  );
}

export function DevViewportStub(props: AtelierViewportProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const propsRef = useRef(props);
  useEffect(() => {
    propsRef.current = props;
  });

  const shown = props.preview?.state ?? props.state;
  const highlight = useMemo(() => new Set(props.preview?.changedPartIds ?? []), [props.preview]);

  useEffect(() => {
    const p = propsRef.current;
    p.onProgress?.(1);
    const api: ViewportApi = {
      async captureViews(opts) {
        const views = opts?.views ?? ["front", "back", "three_quarter"];
        const size = opts?.size ?? 512;
        const out: CapturedView[] = [];
        for (const view of views) {
          const cur = propsRef.current;
          out.push({ view, blob: await renderPng(cur.state, cur, size, view), width: size, height: size });
        }
        return out;
      },
      setView() {},
      getCameraPose: () => POSE,
      frame() {},
      setPatternProgress() {},
      exportGLB: () => Promise.reject(new Error("GLB export needs the 3D engine (dev stub)")),
    };
    p.onReady?.(api);
  }, []);

  function onClick(e: React.MouseEvent<SVGSVGElement>) {
    const target = (e.target as Element).closest("[data-part]");
    const partId = target?.getAttribute("data-part") ?? null;
    const svg = svgRef.current!;
    const rect = svg.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    if (props.mode === "annotate" && partId) {
      const anchor: AnnotationAnchor = {
        partId,
        position: [nx * 2 - 1, 2 - ny * 2, 0],
        normal: [0, 0, 1],
        view: POSE,
      };
      props.onPlaceAnnotation?.(anchor);
      return;
    }
    props.onSelectPart?.(partId);
  }

  const split = props.compare?.mode === "split" ? (props.compare.split ?? 0.5) * 100 : null;
  const toggleBefore = props.compare?.mode === "toggle" && props.compare.showing === "before";

  return (
    <div className={props.className} style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        ref={svgRef}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
        role="img"
        aria-label="Dev viewport stub"
        onClick={onClick}
        style={{ display: "block" }}
      >
        <defs>
          <clipPath id="stub-clip-left">
            <rect x={0} y={0} width={split ?? 100} height={100} />
          </clipPath>
          <clipPath id="stub-clip-right">
            <rect x={split ?? 0} y={0} width={100 - (split ?? 0)} height={100} />
          </clipPath>
        </defs>
        {props.compare && split !== null ? (
          <>
            <Scene state={props.compare.before} props={props} highlight={highlight} clip="left" />
            <Scene state={props.state} props={props} highlight={highlight} clip="right" />
            <line x1={split} x2={split} y1={0} y2={100} stroke="var(--a-ink)" strokeWidth={0.3} />
          </>
        ) : (
          <Scene state={toggleBefore && props.compare ? props.compare.before : shown} props={props} highlight={highlight} />
        )}
        {(props.annotations ?? []).map((a) => {
          const x = ((a.anchor.position[0] + 1) / 2) * 100;
          const y = ((2 - a.anchor.position[1]) / 2) * 100;
          const active = a.id === props.activeAnnotationId;
          return (
            <g
              key={a.id}
              onClick={(e) => {
                e.stopPropagation();
                props.onAnnotationClick?.(a.id);
              }}
              style={{ cursor: "pointer" }}
              opacity={a.status === "resolved" ? 0.45 : 1}
            >
              <circle
                cx={x}
                cy={y}
                r={active ? 2.6 : 2}
                fill={a.color ?? (a.kind === "fit" ? "var(--a-warning)" : a.kind === "ai" ? "var(--a-ai)" : "var(--a-ink)")}
                stroke="var(--a-bg)"
                strokeWidth={0.3}
              />
              <text x={x} y={y + 0.9} fontSize={2.2} textAnchor="middle" fill="var(--a-accent-ink)">
                {a.label}
              </text>
            </g>
          );
        })}
      </svg>
      <span
        style={{ position: "absolute", left: 8, bottom: 8, font: "11px ui-monospace, monospace", color: "var(--a-ink-3)" }}
      >
        Dev viewport stub · engine pending
      </span>
    </div>
  );
}

export default DevViewportStub;
