#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film): the optional 30 s teaser, cut from the FINAL render and mix at bar boundaries
 * only (130 BPM grid of lib/timeline.ts), so the music edit is clean:
 *   idea      bars 8–9   (0:07.38–0:11.08)  Start with an idea → the type picker
 *   flat→3D   bars 14–19  (0:18.46–0:27.69)  teal trim → Create 3D garment → THE DROP → Give it form → the studio
 *   AI        bars 28–29  (0:44.31–0:48.00)  the review, its readable macro, the proposal previewed in 3D
 *   proof     bars 39–41  (1:04.62–1:10.15)  Approve → recorded evidence → the portfolio
 *   end card  bar 48–end  (1:21.23–1:30.00)  the collection → Create. Collaborate. Prove. → the wordmark
 * Picture: frame-exact trims, re-encoded once (x264 CRF 16, BT.709). Sound: the final mix cut at the same frames with
 * 12 ms crossfades, an air whoosh on each cut, then the same limiter + linear loudnorm to −14 LUFS / −1.5 dBTP.
 *   node scripts/film-teaser.mjs [film/out/picture-1080p60.mp4] [film/out/mix.wav] [deliverables/ATELIER-3D-launch-teaser-30s.mp4]
 */
import { spawnSync } from "node:child_process";

const [picture = "film/out/picture-1080p60.mp4", mix = "film/out/mix.wav", out = "deliverables/ATELIER-3D-launch-teaser-30s.mp4"] = process.argv.slice(2);
const FPS = 60, BAR = (4 * 60) / 130, at = (b) => (b - 4) * BAR;
const frame = (t) => Math.round(t * FPS);
const segs = [[at(8), at(10)], [at(14), at(19)], [at(28), at(30)], [at(39), at(42)], [at(48), 90]].map(([a, b]) => [frame(a), frame(b)]);
const run = (args) => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(String(r.stderr).slice(-1500));
  return String(r.stderr);
};
const SR = 48000;
const whoosh = "film/assets/audio/sfx/mixkit-1489.wav";

// picture
const vf = segs.map(([a, b], i) => `[0:v]trim=start_frame=${a}:end_frame=${b},setpts=PTS-STARTPTS[v${i}]`).join(";") +
  `;${segs.map((_, i) => `[v${i}]`).join("")}concat=n=${segs.length}:v=1:a=0,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[v]`;
run(["-y", "-i", picture, "-filter_complex", vf, "-map", "[v]", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-g", "120",
  "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "film/out/teaser-picture.mp4"]);

// sound: segments with short fades at the joins, plus a whoosh peaking on each cut
const durs = segs.map(([a, b]) => (b - a) / FPS);
const cutTimes = durs.slice(0, -1).map((_, i) => durs.slice(0, i + 1).reduce((s, d) => s + d, 0));
let af = segs.map(([a, b], i) => `[0:a]atrim=start=${(a / FPS).toFixed(5)}:end=${(b / FPS).toFixed(5)},asetpts=PTS-STARTPTS` +
  `${i > 0 ? ",afade=t=in:st=0:d=0.012" : ""}${i < segs.length - 1 ? `,afade=t=out:st=${(durs[i] - 0.012).toFixed(5)}:d=0.012` : ""}[a${i}]`).join(";");
af += `;${segs.map((_, i) => `[a${i}]`).join("")}concat=n=${segs.length}:v=0:a=1[music]`;
// the whoosh file's loudest 20 ms window is at 0.720 s (measured); place it so it peaks on the cut
const peak = 0.72;
cutTimes.forEach((c, i) => { const d = Math.max(0, Math.round((c - peak) * 1000)); af += `;[1:a]aformat=channel_layouts=stereo,aresample=${SR},volume=-14dB,adelay=${d}|${d}[w${i}]`; });
af += `;[music]${cutTimes.map((_, i) => `[w${i}]`).join("")}amix=inputs=${1 + cutTimes.length}:normalize=0,alimiter=limit=${10 ** (-4.2 / 20)}:attack=5:release=60:level=false[pre]`;
run(["-y", "-i", mix, "-i", whoosh, "-filter_complex", af, "-map", "[pre]", "-ar", String(SR), "-c:a", "pcm_f32le", "film/out/teaser-pre.wav"]);
const j = JSON.parse(run(["-i", "film/out/teaser-pre.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
run(["-y", "-i", "film/out/teaser-pre.wav", "-af", `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`,
  "-ar", String(SR), "-c:a", "pcm_s24le", "film/out/teaser-mix.wav"]);
run(["-y", "-i", "film/out/teaser-picture.mp4", "-i", "film/out/teaser-mix.wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac_at", "-b:a", "320k", "-ar", String(SR),
  "-movflags", "+faststart", "-metadata", "title=ATELIER 3D — teaser", out]);
console.log(`${out}: segments (frames) ${JSON.stringify(segs)} · ${durs.reduce((s, d) => s + d, 0).toFixed(3)} s · cuts at ${cutTimes.map((c) => c.toFixed(3)).join(", ")} s`);
