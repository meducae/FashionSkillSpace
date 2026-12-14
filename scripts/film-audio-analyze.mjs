#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film, D-film-3): deterministic music analysis.
 *
 *   node scripts/film-audio-analyze.mjs film/assets/audio/music/*.mp3            # summary per track
 *   node scripts/film-audio-analyze.mjs --json out.json --bars track.mp3          # + per-bar map, JSON beat grid
 *
 * Decodes with ffmpeg (mono, 22050 Hz), computes a spectral-flux onset envelope, estimates the tempo by
 * autocorrelation and refines it with a comb search over the whole track (produced tracks keep a fixed tempo),
 * finds the beat phase, the bar phase (downbeat = the beat offset whose bar starts carry the most change), and
 * measures each bar in three bands (low < 150 Hz = kick/bass, mid 150 Hz–3 kHz, high > 5 kHz = hats/air).
 * Output is only measurements; choosing a track and placing cuts is done by the editor (docs/film/storyboard.md).
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { basename } from "node:path";

const SR = 22050, N = 2048, HOP = 512, FPS_ENV = SR / HOP;
const args = process.argv.slice(2);
const jsonOut = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const showBars = args.includes("--bars");
// --downbeat <s>: a downbeat verified by ear or by the beat-level table (overrides the automatic bar phase, which
// can tie on tracks whose fills sit on beat 4). Applies to every file given.
const downbeat = args.includes("--downbeat") ? Number(args[args.indexOf("--downbeat") + 1]) : null;
const files = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--json" && args[i - 1] !== "--downbeat");

function decode(file) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${file}: ${r.stderr}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k], ai = im[i + k], br = re[i + k + len / 2], bi = im[i + k + len / 2];
        const tr = br * cr - bi * ci, ti = br * ci + bi * cr;
        re[i + k] = ar + tr; im[i + k] = ai + ti; re[i + k + len / 2] = ar - tr; im[i + k + len / 2] = ai - ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

function analyse(file) {
  const x = decode(file);
  const frames = Math.floor((x.length - N) / HOP) + 1;
  const win = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const bins = N / 2 + 1, hz = SR / N;
  const lowTop = Math.round(150 / hz), midTop = Math.round(3000 / hz), highBot = Math.round(5000 / hz);
  const flux = new Float64Array(frames), low = new Float64Array(frames), mid = new Float64Array(frames), high = new Float64Array(frames);
  const lowFlux = new Float64Array(frames);
  let prev = new Float64Array(bins);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let f = 0; f < frames; f++) {
    const o = f * HOP;
    for (let i = 0; i < N; i++) { re[i] = x[o + i] * win[i]; im[i] = 0; }
    fft(re, im);
    const cur = new Float64Array(bins);
    let fl = 0, lf = 0, el = 0, em = 0, eh = 0;
    for (let k = 0; k < bins; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      const m = Math.log1p(1000 * Math.sqrt(p));
      cur[k] = m;
      const d = m - prev[k];
      if (d > 0) { fl += d; if (k <= lowTop) lf += d; }
      if (k <= lowTop) el += p; else if (k <= midTop) em += p; else if (k >= highBot) eh += p;
    }
    flux[f] = fl; lowFlux[f] = lf; low[f] = el; mid[f] = em; high[f] = eh; prev = cur;
  }
  // High-pass the onset envelope (subtract a 1 s moving average), half-wave rectify, normalise.
  const env = new Float64Array(frames);
  const w = Math.round(FPS_ENV);
  let acc = 0;
  for (let f = 0; f < frames; f++) {
    acc += flux[f]; if (f >= w) acc -= flux[f - w];
    env[f] = Math.max(0, flux[f] - acc / Math.min(f + 1, w));
  }
  const envMax = env.reduce((a, b) => Math.max(a, b), 0) || 1;
  for (let f = 0; f < frames; f++) env[f] /= envMax;

  // Coarse tempo: autocorrelation over 60–200 BPM.
  const ac = (lag) => { let s = 0; for (let f = lag; f < frames; f++) s += env[f] * env[f - lag]; return s / (frames - lag); };
  const cands = [];
  for (let bpm = 60; bpm <= 200; bpm += 0.5) cands.push({ bpm, s: ac(Math.round((60 / bpm) * FPS_ENV)) });
  const peaks = cands.filter((c, i) => i > 0 && i < cands.length - 1 && c.s >= cands[i - 1].s && c.s >= cands[i + 1].s).sort((a, b) => b.s - a.s).slice(0, 4);

  // Comb refinement: score = mean envelope (linear interp) at phase + k·period, best phase per tempo.
  const at = (t) => { const p = t * FPS_ENV, i = Math.floor(p), fr = p - i; return i + 1 < frames ? env[i] * (1 - fr) + env[i + 1] * fr : 0; };
  const dur = x.length / SR;
  const comb = (bpm) => {
    const period = 60 / bpm; let best = { s: -1, phase: 0 };
    for (let ph = 0; ph < period; ph += 0.002) {
      let s = 0, n = 0;
      for (let t = ph; t < dur - 0.05; t += period) { s += at(t); n++; }
      if (s / n > best.s) best = { s: s / n, phase: ph };
    }
    return { bpm, ...best };
  };
  // Refine ±4 BPM around the strongest peak in 90–140 BPM (house/tech-house range), else the strongest peak.
  const seed = peaks.find((p) => p.bpm >= 90 && p.bpm <= 140) ?? peaks[0];
  let best = comb(seed.bpm);
  for (let bpm = seed.bpm - 4; bpm <= seed.bpm + 4; bpm += 0.05) { const c = comb(+bpm.toFixed(2)); if (c.s > best.s) best = c; }
  for (let bpm = best.bpm - 0.05; bpm <= best.bpm + 0.05; bpm += 0.005) { const c = comb(+bpm.toFixed(3)); if (c.s > best.s) best = c; }
  const period = 60 / best.bpm;

  // Band energy per beat, then the bar phase: the beat offset (0..3) whose bar starts carry the largest change
  // between the previous and the next bar (phrases start on downbeats).
  const beatTimes = [];
  for (let t = best.phase; t < dur - period * 0.5; t += period) beatTimes.push(t);
  const bandAt = (arr, t0, t1) => { let s = 0, n = 0; for (let f = Math.floor(t0 * FPS_ENV); f < Math.min(frames, Math.floor(t1 * FPS_ENV)); f++) { s += arr[f]; n++; } return n ? s / n : 0; };
  const beatBands = beatTimes.map((t) => [bandAt(low, t, t + period), bandAt(mid, t, t + period), bandAt(high, t, t + period)]);
  const db = (v) => 10 * Math.log10(v + 1e-12);
  // Section changes (bass/kick in or out, hats in or out) are sustained steps of several dB, and producers place them
  // on downbeats. step(b) = |mean dB of beats b..b+3 − mean dB of beats b−4..b−1|; every local-maximum step ≥ 6 dB
  // votes for its beat index mod 4 with its size, and the winner is the bar phase. (Single hits do not vote.)
  const votes = [0, 0, 0, 0];
  for (const band of [0, 2]) {
    const lv = beatBands.map((v) => db(v[band]));
    const mean = (a, b) => lv.slice(a, b).reduce((s, v) => s + v, 0) / (b - a);
    const step = lv.map((_, b) => (b >= 4 && b + 4 <= lv.length ? Math.abs(mean(b, b + 4) - mean(b - 4, b)) : 0));
    for (let b = 4; b + 4 <= lv.length; b++) {
      const localMax = step[b] >= Math.max(step[b - 1], step[b - 2], step[b + 1] ?? 0, step[b + 2] ?? 0);
      if (step[b] >= 6 && localMax) votes[b % 4] += step[b];
    }
  }
  const voted = votes.indexOf(Math.max(...votes));
  const barOffset = downbeat === null ? voted : ((Math.round((downbeat - best.phase) / period) % 4) + 4) % 4;
  const bars = [];
  for (let b = barOffset; b + 4 <= beatBands.length; b += 4) {
    const t0 = beatTimes[b], t1 = t0 + 4 * period;
    bars.push({ t: +t0.toFixed(3), low: +db(bandAt(low, t0, t1)).toFixed(1), mid: +db(bandAt(mid, t0, t1)).toFixed(1), high: +db(bandAt(high, t0, t1)).toFixed(1),
      kick: +bandAt(lowFlux, t0, t1).toFixed(2) });
  }
  return { file: basename(file), duration: +dur.toFixed(2), bpm: +best.bpm.toFixed(3), beatPhase: +best.phase.toFixed(3), barOffset,
    firstDownbeat: +(beatTimes[barOffset] ?? 0).toFixed(3), barVotes: votes.map((v) => Math.round(v)), comb: +best.s.toFixed(3), acPeaks: peaks.map((p) => p.bpm), bars };
}

const results = [];
for (const f of files) {
  const r = analyse(f); results.push(r);
  const lows = r.bars.map((b) => b.low), max = Math.max(...lows);
  // One character per bar: low band within 3 dB of the loudest bar = '█', within 8 dB = '▆', 14 dB = '▃', else '·'.
  const map = r.bars.map((b) => (max - b.low < 3 ? "█" : max - b.low < 8 ? "▆" : max - b.low < 14 ? "▃" : "·")).join("");
  console.log(`${r.file.padEnd(18)} ${String(r.duration).padStart(7)} s  ${r.bpm.toFixed(2).padStart(7)} BPM  comb ${r.comb}  first downbeat ${r.firstDownbeat}s (votes ${r.barVotes.join("/")}${downbeat === null ? "" : ", set by --downbeat"})  bars ${r.bars.length}  ac ${r.acPeaks.join("/")}`);
  console.log(`  low/bar ${map}`);
  if (showBars) for (const [i, b] of r.bars.entries()) console.log(`  bar ${String(i + 1).padStart(3)}  ${b.t.toFixed(2).padStart(7)} s  low ${b.low}  mid ${b.mid}  high ${b.high}  kickflux ${b.kick}`);
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(results, null, 1));
