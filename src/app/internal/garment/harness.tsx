"use client";
/**
 * Dev-only harness: renders buildGarmentGlb(spec) in the REAL engine (AtelierViewport) next to drawFlat front/back.
 * Query: ?type=jacket&len=66&ease=32&flare=0&drop=8&neck=stand&slen=62&swidth=12&cuff=band&closure=zip&hem=straight
 *        &chest=none&hip=welt&yoke=1&side=1&stripe=1&trim=0&view=front|back|left|right|three_quarter|detail
 *        &cam=px,py,pz,tx,ty,tz[,fov]&flats=0&bg=%23e9e6df&mode=pattern&env=atelier|studio|daylight|evening
 * Sets window.__ATELIER_READY__ = true once the scene has rendered and settled.
 */
import { useEffect, useMemo, useState } from "react";
import { DESIGN_STATE_SCHEMA, STANDARD_VIEWS, type DesignState, type StandardView } from "@/contracts/design-state";
import {
  CHEST_POCKETS, CLOSURES, CUFFS, GARMENT_TYPES, HEMS, HIP_POCKETS, NECKLINES, normalizeGarmentSpec, presetFor,
  type GarmentSpec, type GarmentType,
} from "@/contracts/garment";
import type { ViewportApi } from "@/contracts/viewport";
import { buildGarment, buildGarmentGlb, drawFlat, type FlatDrawing } from "@/garment";
import { makePartId } from "@/lib/design-state";
import { AtelierViewport } from "@/three/viewport";

declare global { interface Window { __ATELIER_READY__?: boolean; __GARMENT_STATS__?: Record<string, unknown> } }

const pick = <T extends string>(list: readonly T[], v: string | null, fallback: T): T => (v && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const num = (v: string | null, fallback: number) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : fallback);
const flag = (v: string | null, fallback: boolean) => (v === null ? fallback : v === "1");

function specFrom(q: URLSearchParams): GarmentSpec {
  const type = pick(GARMENT_TYPES, q.get("type"), "tshirt" as GarmentType);
  const p = presetFor(type);
  return normalizeGarmentSpec({
    ...p,
    body: { length: num(q.get("len"), p.body.length), ease: num(q.get("ease"), p.body.ease), flare: num(q.get("flare"), p.body.flare), shoulderDrop: num(q.get("drop"), p.body.shoulderDrop) },
    neckline: pick(NECKLINES, q.get("neck"), p.neckline),
    sleeve: { length: num(q.get("slen"), p.sleeve.length), width: num(q.get("swidth"), p.sleeve.width), cuff: pick(CUFFS, q.get("cuff"), p.sleeve.cuff) },
    closure: pick(CLOSURES, q.get("closure"), p.closure),
    hem: pick(HEMS, q.get("hem"), p.hem),
    pockets: { chest: pick(CHEST_POCKETS, q.get("chest"), p.pockets.chest), hip: pick(HIP_POCKETS, q.get("hip"), p.pockets.hip) },
    panels: { yoke: flag(q.get("yoke"), p.panels.yoke), side: flag(q.get("side"), p.panels.side), sleeveStripe: flag(q.get("stripe"), p.panels.sleeveStripe), edgeTrim: flag(q.get("trim"), p.panels.edgeTrim) },
  });
}

async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytes.slice().buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const FILL: Record<string, string> = {
  body: "#ebe5d6", yoke: "#e1d7c0", "side-panels": "#d9ceb6", sleeves: "#e7e0cf", "sleeve-stripes": "#c9b994", cuffs: "#ddd3bd",
  collar: "#e3dac6", hood: "#e5ddcb", lapels: "#ddd2bb", placket: "#e0d7c2", pockets: "#e9e1d0", "hem-band": "#d6cbb2",
  trim: "#b9a57e", lining: "#c9bfa8", hardware: "#4a4a4d",
};

function Flat({ drawing, label }: { drawing: FlatDrawing & { silhouette?: string }; label: string }) {
  return (
    <figure style={{ margin: 0, flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <figcaption style={{ font: "11px/1.4 ui-monospace, monospace", color: "#6b665c" }}>{label}</figcaption>
      <svg viewBox={drawing.viewBox} style={{ flex: 1, minHeight: 0, width: "100%" }} aria-label={label}>
        {drawing.regions.map((r) => (
          <path key={r.region} d={r.d} fill={FILL[r.region] ?? "#eee"} stroke="#2b2a28" strokeWidth={0.18} strokeLinejoin="round" data-region={r.region} />
        ))}
        {(drawing as { insides?: { region: string; d: string }[] }).insides?.map((r, i) => (
          <path key={"in" + i} d={r.d} fill={FILL[r.region] ?? "#eee"} stroke="#2b2a28" strokeWidth={0.12} style={{ filter: "brightness(0.82)" }} />
        ))}
        {drawing.details.map((d, i) => (
          <path key={i} d={d.d} fill="none" stroke={d.kind === "zip" ? "#2b2a28" : "#4b4740"} strokeWidth={d.kind === "zip" ? 0.5 : 0.12}
            strokeDasharray={d.kind === "stitch" ? "0.45 0.3" : d.kind === "zip" ? "0.15 0.12" : undefined} data-kind={d.kind} />
        ))}
      </svg>
    </figure>
  );
}

export default function Harness() {
  const [q] = useState(() => new URLSearchParams(location.search));
  const spec = useMemo(() => specFrom(q), [q]);
  const [state, setState] = useState<DesignState | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const flats = q.get("flats") !== "0";
  const view = pick(STANDARD_VIEWS, q.get("view"), "three_quarter" as StandardView);
  const flatFront = useMemo(() => drawFlat(spec, "front"), [spec]);
  const flatBack = useMemo(() => drawFlat(spec, "back"), [spec]);

  useEffect(() => {
    window.__ATELIER_READY__ = false;
    let live = true, objectUrl: string | null = null;
    (async () => {
      const t0 = performance.now();
      const bytes = buildGarmentGlb(spec);
      const ms = performance.now() - t0;
      const mesh = buildGarment(spec);
      const triangles = mesh.regions.reduce((s, r) => s + r.indices.length / 3, 0);
      const hash = await sha256(bytes);
      if (!live) return;
      objectUrl = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "model/gltf-binary" }));
      const s = { buildMs: Math.round(ms * 10) / 10, triangles, bytes: bytes.byteLength, regions: mesh.regions.map((r) => r.region), bounds: mesh.bounds, spec };
      window.__GARMENT_STATS__ = s;
      setStats(s);
      setUrl(objectUrl);
      // ?tint=1 colours every region differently (to check where regions land); part ids follow makePartId.
      const tints = ["#c9b18a", "#8aa0b8", "#b8848a", "#93a986", "#c7a35a", "#7f8fa6", "#a98bb0", "#d08c5c", "#6f9c9a", "#b0a07a", "#9b7f6a", "#86a3c2", "#c4c09a", "#7a7f88", "#444444"];
      const parts: DesignState["parts"] = q.get("tint") === "1"
        ? Object.fromEntries(mesh.regions.map((r, i) => [makePartId(i, r.region), { color: tints[i % tints.length] }]))
        : {};
      // ?mat=body:adras-madder-saffron,trim:atlas-khan-festive  ·  ?color=lining:#2b2f45
      for (const [key, field] of [["mat", "material"], ["color", "color"]] as const) {
        for (const pair of (q.get(key) ?? "").split(",").filter(Boolean)) {
          const [region, value] = pair.split(":");
          const index = mesh.regions.findIndex((r) => r.region === region);
          if (index < 0 || !value) continue;
          const id = makePartId(index, region);
          parts[id] = { ...parts[id], [field]: value };
        }
      }
      setState({
        schema: DESIGN_STATE_SCHEMA,
        base: { assetId: "garment-preview", blobHash: hash },
        parts,
        accessories: [],
        presentation: { environment: pick(["atelier", "studio", "daylight", "evening"] as const, q.get("env"), "atelier"), exposure: 1, background: q.get("bg") ?? "#e9e6df", mannequin: false },
        garment: spec,
      });
    })().catch((e: unknown) => setError(String(e)));
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [spec, q]);

  const onReady = async (api: ViewportApi) => {
    const cam = q.get("cam")?.split(",").map(Number);
    if (cam && cam.length >= 6 && cam.every(Number.isFinite)) {
      api.setView({ position: [cam[0], cam[1], cam[2]], target: [cam[3], cam[4], cam[5]], fov: cam[6] ?? 32 }, { animate: false });
    } else api.setView(view, { animate: false });
    const engine = api as ViewportApi & { settled?: boolean; triangles?: number };
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      if (i > 3 && engine.settled) break;
    }
    await new Promise((r) => requestAnimationFrame(r));
    window.__ATELIER_READY__ = true;
  };

  if (error) return <output role="alert">{error}</output>;
  return (
    <main style={{ position: "fixed", inset: 0, display: "flex", background: q.get("bg") ?? "#e9e6df" }}>
      <section style={{ position: "relative", flex: flats ? "0 0 58%" : "1 1 auto" }}>
        {state && url ? (
          <AtelierViewport state={state} resolveBlobUrl={() => url} mode={q.get("mode") === "pattern" ? "pattern" : "navigate"} patternProgress={q.get("mode") === "pattern" ? 1 : 0}
            onReady={(a) => { void onReady(a); }} onError={(e) => setError(e.code + " " + e.message)} />
        ) : null}
        <pre style={{ position: "absolute", left: 10, bottom: 6, margin: 0, font: "10px/1.35 ui-monospace, monospace", color: "#6b665c", pointerEvents: "none" }}>
          {`${spec.type} · ${stats.triangles ?? "…"} tris · ${stats.buildMs ?? "…"} ms · ${(stats.regions as string[] | undefined)?.join(", ") ?? ""}`}
        </pre>
      </section>
      {flats ? (
        <aside style={{ flex: 1, display: "flex", gap: 8, padding: "12px 16px", minWidth: 0 }}>
          <Flat drawing={flatFront} label="front" />
          <Flat drawing={flatBack} label="back" />
        </aside>
      ) : null}
    </main>
  );
}
