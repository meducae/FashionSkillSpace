"use client";
/** The film's thumbnail (/internal/film?thumb=1): the same real assets as the film — the engine plate of the saved chapan
 *  V2, the official wordmark, the founder's line — composed as one still. */
import { Wordmark } from "@/icons/wordmark";
import { C, Grain, Img, Vignette, font, plateFrame } from "./lib/ui";

export function Thumbnail() {
  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 48% 70% at 70% 52%, rgb(58 66 76 / 0.95), #0b0c0e 78%)" }} />
      <Img src={plateFrame("chapanV2", 40)} box={[700, -60, 1440, 1200]} />
      <div style={{ position: "absolute", left: 120, top: 404, color: C.paper }}>
        <Wordmark height={116} master="large" decorative />
      </div>
      <div style={{ position: "absolute", left: 124, top: 560, ...font.text(500), fontSize: 44, color: C.ink2 }}>GitHub for Fashion.</div>
      <div style={{ position: "absolute", left: 126, top: 640, ...font.mono(400), fontSize: 18, letterSpacing: "0.08em", textTransform: "uppercase", color: C.ink3 }}>
        Launch film · 90 s
      </div>
      <Vignette strength={0.45} />
      <Grain frame={1} opacity={0.05} />
    </>
  );
}
