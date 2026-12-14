"use client";
/**
 * ATELIER 3D launch film, the composition (atelier-film, D-film-1). One 1920×1080 stage renders FRAME n of the film:
 * every value is computed from t = n / FPS (lib/motion, lib/timeline), so scripts/film-render.mjs can step frames
 * with window.__setFrame(n) and screenshot them, in any order and in parallel, and always get the same picture.
 *   /internal/film?frame=1329 shows one frame (dev); ?play=1 plays it in real time (preview only, not for rendering).
 */
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CUES, DURATION, FPS, FRAMES, M, TRACK_OFFSET, BPM } from "./lib/timeline";
import { Grain, Vignette } from "./lib/ui";
import { S1Brand, S2Idea, S3Form } from "./scenes/a";
import { S4Atelier, S4bAlternatives, S5Intelligence } from "./scenes/b";
import { S6Together, S7Experience, S8Finale } from "./scenes/c";
import type { FilmData } from "./scenes/types";
import { Thumbnail } from "./thumbnail";

declare global {
  interface Window {
    __setFrame?: (n: number) => Promise<void>;
    __filmReady?: boolean;
    __filmInfo?: unknown;
  }
}

const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function imagesSettled(root: HTMLElement) {
  const imgs = [...root.querySelectorAll("img")];
  await Promise.all(imgs.map((img) => (img.complete && img.naturalWidth > 0 ? img.decode().catch(() => undefined)
    : new Promise<void>((res) => {
      const done = () => { img.removeEventListener("load", done); img.removeEventListener("error", done); res(); };
      img.addEventListener("load", done);
      img.addEventListener("error", done);
    }).then(() => img.decode().catch(() => undefined)))));
}

async function load(): Promise<FilmData> {
  const json = (url: string) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
  const [designs, catalog, reveal] = await Promise.all([
    json("/internal/film/asset/data/designs.json"),
    json("/library/catalog.json"),
    json("/internal/film/asset/plates/reveal/meta.json"),
  ]);
  return { designs, fabrics: catalog.materials, reveal };
}

export default function Film() {
  const [frame, setFrame] = useState(() => {
    const q = new URLSearchParams(location.search);
    return Math.max(0, Math.min(FRAMES - 1, Number(q.get("frame") ?? 0) || 0));
  });
  const [data, setData] = useState<FilmData | null>(null);
  const [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    load().then(setData, (e: unknown) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!data) return;
    window.__filmInfo = { fps: FPS, frames: FRAMES, duration: DURATION, bpm: BPM, trackOffset: TRACK_OFFSET, moments: M, cues: CUES };
    window.__setFrame = async (n: number) => {
      flushSync(() => setFrame(n));
      if (stage.current) await imagesSettled(stage.current);
      await raf();
      await raf();
    };
    void document.fonts.ready.then(async () => {
      if (stage.current) await imagesSettled(stage.current);
      window.__filmReady = true;
    });
    const q = new URLSearchParams(location.search);
    if (q.get("play") === "1") {
      let start = performance.now() - (Number(q.get("frame") ?? 0) / FPS) * 1000, id = 0;
      const tick = () => { setFrame(Math.min(FRAMES - 1, Math.floor(((performance.now() - start) / 1000) * FPS))); id = requestAnimationFrame(tick); };
      id = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(id);
    }
  }, [data]);

  if (error) return <output role="alert" style={{ color: "#fff" }}>{error}</output>;
  const t = frame / FPS;
  return (
    <main style={{ position: "fixed", inset: 0, background: "#000", overflow: "hidden" }}>
      <style>{`html,body{background:#000!important;overflow:hidden!important} nextjs-portal{display:none!important}`}</style>
      <div ref={stage} data-film-stage data-frame={frame}
        style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, overflow: "hidden", background: "var(--a-bg)", color: "var(--a-ink)" }}>
        {data && new URLSearchParams(location.search).get("thumb") === "1" ? <Thumbnail /> : data ? (
          <>
            <S1Brand t={t} frame={frame} data={data} />
            <S2Idea t={t} frame={frame} data={data} />
            <S3Form t={t} frame={frame} data={data} />
            <S4Atelier t={t} frame={frame} data={data} />
            <S4bAlternatives t={t} frame={frame} data={data} />
            <S5Intelligence t={t} frame={frame} data={data} />
            <S6Together t={t} frame={frame} data={data} />
            <S7Experience t={t} frame={frame} data={data} />
            <S8Finale t={t} frame={frame} data={data} />
            <Vignette strength={0.28} />
            <Grain frame={frame} opacity={0.05} />
          </>
        ) : null}
      </div>
    </main>
  );
}
