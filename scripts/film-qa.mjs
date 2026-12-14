#!/usr/bin/env node
/**
 * ATELIER 3D launch film (atelier-film): QA of a rendered deliverable (brief §22/§23 phase 9).
 *   node scripts/film-qa.mjs deliverables/ATELIER-3D-launch-film.mp4 [outDir=film/out/qa]
 * Streams and tags (H.264/AAC, 1920×1080, 60 fps, BT.709), faststart (moov before mdat), black frames (blackdetect),
 * long holds (freezedetect ≥ 1.5 s, informational), loudness and peaks of the ENCODED audio (ebur128 true peak,
 * astats), and contact sheets of one frame per second (two sheets of 45, left→right, top→bottom = 0…89 s).
 */
import { spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, readSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const [file, outDir = "film/out/qa"] = process.argv.slice(2);
if (!file) throw new Error("usage: node scripts/film-qa.mjs <film.mp4> [outDir]");
mkdirSync(outDir, { recursive: true });
const sh = (cmd, args) => {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`${cmd} failed: ${String(r.stderr).slice(-800)}`);
  return { out: String(r.stdout), err: String(r.stderr) };
};

const probe = JSON.parse(sh("ffprobe", ["-v", "error", "-show_format", "-show_streams", "-of", "json", file]).out);
const v = probe.streams.find((s) => s.codec_type === "video"), a = probe.streams.find((s) => s.codec_type === "audio");

// top-level MP4 boxes, in file order
const boxes = [];
{
  const fd = openSync(file, "r"), size = statSync(file).size, head = Buffer.alloc(16);
  for (let off = 0; off < size && boxes.length < 64;) {
    readSync(fd, head, 0, 16, off);
    let len = head.readUInt32BE(0);
    const type = head.toString("latin1", 4, 8);
    if (len === 1) len = Number(head.readBigUInt64BE(8));
    if (len < 8) break;
    boxes.push(type);
    off += len;
  }
  closeSync(fd);
}

const black = [...sh("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vf", "blackdetect=d=0.05:pic_th=0.98:pix_th=0.06", "-an", "-f", "null", "-"]).err
  .matchAll(/black_start:([\d.]+) black_end:([\d.]+) black_duration:([\d.]+)/g)].map((m) => ({ start: +m[1], end: +m[2], duration: +m[3] }));
const freezes = [...sh("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vf", "freezedetect=n=0.002:d=1.5", "-an", "-f", "null", "-"]).err
  .matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)/g)].map((m) => ({ start: +m[1], duration: +m[2] }));
const r128 = sh("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]).err;
const summary = r128.slice(r128.lastIndexOf("Summary"));
const num = (k) => Number((summary.match(new RegExp(`${k}:\\s+(-?[\\d.]+)`)) ?? [])[1]);
const astats = sh("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "astats=measure_perchannel=none", "-f", "null", "-"]).err;
const stat = (k) => Number((astats.match(new RegExp(`${k}:\\s+(-?[\\d.]+)`)) ?? [])[1]);

const sheets = Math.ceil(Number(probe.format.duration) / 45);
for (const [i, from] of Array.from({ length: sheets }, (_, k) => [k + 1, k * 45])) {
  sh("ffmpeg", ["-v", "error", "-y", "-ss", String(from + 0.5), "-i", file, "-vf", "fps=1,scale=480:-1,tile=9x5:padding=4:color=0x202020", "-frames:v", "1",
    path.join(outDir, `contact-${i}.jpg`)]);
}
const report = {
  file, sizeMB: +(statSync(file).size / 1e6).toFixed(1), durationS: +Number(probe.format.duration).toFixed(3),
  video: { codec: v.codec_name, profile: v.profile, width: v.width, height: v.height, fps: v.r_frame_rate, pixFmt: v.pix_fmt,
    colorSpace: v.color_space, primaries: v.color_primaries, transfer: v.color_transfer, range: v.color_range, frames: Number(v.nb_frames), bitrateMbps: +(Number(v.bit_rate) / 1e6).toFixed(2) },
  audio: a ? { codec: a.codec_name, sampleRate: Number(a.sample_rate), channels: a.channels, bitrateKbps: Math.round(Number(a.bit_rate) / 1000), durationS: +Number(a.duration).toFixed(3) } : null,
  faststart: boxes.indexOf("moov") > -1 && boxes.indexOf("moov") < boxes.indexOf("mdat"), topLevelBoxes: boxes,
  blackFrames: black, freezesOver1_5s: freezes,
  loudness: { integratedLUFS: num("I"), lraLU: num("LRA"), truePeakDBTP: num("Peak"), samplePeakDB: stat("Peak level dB"), rmsDB: stat("RMS level dB"),
    clippedSamples: stat("Number of samples clipped") || 0 },
};
writeFileSync(path.join(outDir, "qa.json"), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
