#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film, D-film-3): the soundtrack, cut to the picture's own cue list.
 *
 *   node scripts/film-render.mjs http://localhost:3015 --cues film/out/cues.json   # the cue list, from the page
 *   node scripts/film-audio.mjs film/out/cues.json film/out/mix.wav
 *   node scripts/film-audio.mjs film/out/cues.json film/out/sfx-only.wav --no-music film/out/mix.json   # SFX at the main mix's levels
 *
 * Music: "Cat Walk" (Arulo, Mixkit Stock Music Free License) from track bar 4 (TRACK_OFFSET) to the downbeat of bar 52,
 * then that downbeat's beat with tempo echoes (1/8, 1/4, dotted) as the ending tail. No internal cuts.
 * SFX (Mixkit Sound Effects Free License): each file is peak-normalised, then placed so its ONSET or its LOUDEST moment
 * (impacts, whooshes) lands on the cue time, at the cue's gain. Mix → two-pass loudnorm to −14 LUFS integrated, true
 * peak ≤ −1 dBTP, then measured again (ebur128 + astats) and the numbers written next to the mix.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const [cuesFile, out, ...rest] = process.argv.slice(2);
if (!cuesFile || !out) throw new Error("usage: node scripts/film-audio.mjs <cues.json> <out.wav> [--no-music <main mix.json>]");
const noMusic = rest.includes("--no-music");
const info = JSON.parse(readFileSync(cuesFile, "utf8"));
const MUSIC = "film/assets/audio/music/mixkit-371.mp3";
const SFX = (id) => `film/assets/audio/sfx/${id}.wav`;
const SR = 48000;
const BEAT = 60 / info.bpm;
const END = info.duration;
const musicEnd = info.moments.musicEnd;

function run(args, opts = {}) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args], { maxBuffer: 1 << 30, ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${String(r.stderr).slice(-1500)}`);
  return r;
}
function pcm(file) {
  const r = run(["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"]);
  return new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4);
}
/** Onset (first sample above −42 dBFS of the file's peak) and loudest 20 ms window, in seconds; peak level. */
function analyse(file) {
  const x = pcm(file);
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const thr = peak * 10 ** (-42 / 20);
  let onset = 0;
  while (onset < x.length && Math.abs(x[onset]) < thr) onset++;
  const w = Math.round(0.02 * SR);
  let best = 0, at = 0, acc = 0;
  for (let i = 0; i < x.length; i++) {
    acc += x[i] * x[i];
    if (i >= w) acc -= x[i - w] * x[i - w];
    if (acc > best) { best = acc; at = i - w / 2; }
  }
  return { onset: onset / SR, loudest: Math.max(0, at) / SR, peakDb: 20 * Math.log10(peak || 1e-9), length: x.length / SR };
}

const inputs = [];
const filters = [];
const mixLabels = [];
if (!noMusic) {
  const off = info.trackOffset;
  inputs.push("-i", MUSIC);
  // main: film 0 → bar 52 downbeat
  filters.push(`[0:a]atrim=start=${off.toFixed(4)}:end=${(off + musicEnd).toFixed(4)},asetpts=PTS-STARTPTS,aresample=${SR},afade=t=in:st=0:d=0.35,afade=t=out:st=${(musicEnd - 0.02).toFixed(4)}:d=0.02,volume=-4dB[mus]`);
  // tail: the downbeat's beat with tempo echoes, fading out before the end
  const b = (BEAT * 1000).toFixed(0), e = (BEAT * 500).toFixed(0), d = (BEAT * 1500).toFixed(0);
  filters.push(`[0:a]atrim=start=${(off + musicEnd).toFixed(4)}:end=${(off + musicEnd + BEAT).toFixed(4)},asetpts=PTS-STARTPTS,aresample=${SR},afade=t=out:st=${(BEAT - 0.05).toFixed(3)}:d=0.05,` +
    `apad=pad_dur=2,aecho=0.9:0.85:${e}|${b}|${d}:0.42|0.3|0.18,lowpass=f=6500,volume=-4dB,afade=t=out:st=${(END - musicEnd - 0.95).toFixed(3)}:d=0.9,adelay=${Math.round(musicEnd * 1000)}|${Math.round(musicEnd * 1000)}[tail]`);
  mixLabels.push("[mus]", "[tail]");
}
const report = [];
info.cues.forEach((cue, i) => {
  const file = SFX(cue.sfx);
  const a = analyse(file);
  const anchor = cue.align === "peak" ? a.loudest : a.onset;
  const start = cue.t - anchor;
  const skip = Math.max(0, -start);
  const delayMs = Math.max(0, Math.round(start * 1000));
  const gain = cue.gain - a.peakDb - 1; // peak-normalise to −1 dBFS, then the cue's gain
  inputs.push("-i", file);
  const k = inputs.filter((v) => v === "-i").length - 1;
  filters.push(`[${k}:a]aresample=${SR},aformat=channel_layouts=stereo,atrim=start=${skip.toFixed(4)},asetpts=PTS-STARTPTS,volume=${gain.toFixed(2)}dB,adelay=${delayMs}|${delayMs}[s${i}]`);
  mixLabels.push(`[s${i}]`);
  report.push({ t: +cue.t.toFixed(3), frame: Math.round(cue.t * info.fps), sfx: cue.sfx, align: cue.align, anchor: +anchor.toFixed(3), start: +start.toFixed(3), gain: cue.gain, note: cue.note });
});
filters.push(`${mixLabels.join("")}amix=inputs=${mixLabels.length}:normalize=0:dropout_transition=0,atrim=end=${END},apad=whole_dur=${END}[mix]`);
const pre = out.replace(/\.wav$/, ".pre.wav");
// float intermediate: the sum may exceed 0 dBFS before normalisation, and must not clip there
run(["-y", ...inputs, "-filter_complex", filters.join(";"), "-map", "[mix]", "-ar", String(SR), "-c:a", "pcm_f32le", pre]);

// a transparent look-ahead limiter (−4.2 dBFS ceiling, 5 ms attack) so the normalisation below can stay LINEAR
// (one gain for the whole film, no pumping): two-pass loudnorm to −14 LUFS, true peak −1.5 dBTP (margin for AAC)
const lim = out.replace(/\.wav$/, ".lim.wav");
run(["-y", "-i", pre, "-af", `alimiter=limit=${10 ** (-4.2 / 20)}:attack=5:release=60:level=false:asc=1`, "-ar", String(SR), "-c:a", "pcm_f32le", lim]);
const meas = (file) => {
  const r = run(["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const s = String(r.stderr).slice(String(r.stderr).lastIndexOf("Summary"));
  const num = (k) => Number((s.match(new RegExp(`${k}:\\s+(-?[\\d.]+)`)) ?? [])[1]);
  const st = run(["-i", file, "-af", "astats=measure_perchannel=none:measure_overall=Peak_level+RMS_level", "-f", "null", "-"]);
  const sp = String(st.stderr);
  return { integratedLUFS: num("I"), lra: num("LRA"), truePeakDBTP: num("Peak"), samplePeakDB: Number((sp.match(/Peak level dB:\s+(-?[\d.]+)/) ?? [])[1]),
    rmsDB: Number((sp.match(/RMS level dB:\s+(-?[\d.]+)/) ?? [])[1]) };
};
if (noMusic) {
  // The no-music version keeps the main film's sound effects EXACTLY as loud as in the main mix: the same limiter and
  // the same single gain the main mix received (read from its report), no normalisation of its own.
  const main = JSON.parse(readFileSync(rest[rest.indexOf("--no-music") + 1] ?? "film/out/mix.json", "utf8"));
  const gain = main.final.integratedLUFS - main.limited.integratedLUFS;
  run(["-y", "-i", lim, "-af", `volume=${gain.toFixed(2)}dB`, "-ar", String(SR), "-c:a", "pcm_s24le", out]);
  const result = { gainFromMainMix: gain, final: meas(out), cues: report };
  writeFileSync(out.replace(/\.wav$/, ".json"), JSON.stringify(result, null, 1));
  console.log(JSON.stringify({ gainFromMainMix: gain, final: result.final }, null, 1));
  process.exit(0);
}
const m1 = run(["-i", lim, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]);
const j = JSON.parse(String(m1.stderr).match(/\{[^{}]*"input_i"[^{}]*\}/)[0]);
run(["-y", "-i", lim, "-af", `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=${SR}`,
  "-ar", String(SR), "-c:a", "pcm_s24le", out]);
const linear = String(run(["-i", lim, "-af", `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true:print_format=json`, "-f", "null", "-"]).stderr).match(/"normalization_type"\s*:\s*"(\w+)"/)?.[1];
j.normalization_type = linear;
const result = { pre: meas(pre), limited: meas(lim), final: meas(out), loudnormPass1: { input_i: j.input_i, input_tp: j.input_tp, input_lra: j.input_lra }, cues: report };
writeFileSync(out.replace(/\.wav$/, ".json"), JSON.stringify(result, null, 1));
console.log(JSON.stringify({ pre: result.pre, limited: result.limited, final: result.final, normalisation: j.normalization_type }, null, 1));
