# ATELIER 3D launch film — audio licence manifest

Owner: `atelier-film` · 14 Dec 2026 · Decisions D-film-3 (music, beat map, mix).

The files themselves are not in git (`film/.gitignore`): both Mixkit licences forbid redistributing the raw items on
their own. They are downloaded to `film/assets/audio/music/` and `film/assets/audio/sfx/` (file name = `mixkit-<id>`).

## Licences (read at the source on 14 Dec 2026)

**Mixkit Stock Music Free License** — https://mixkit.co/license/#musicFree (modal text: `https://mixkit.co/license/modal/musicFree/`)
- Commercial and non-commercial projects, free; no attribution required.
- "download, copy, modify, distribute and publicly perform the Music Items on any web or social media platform, including
  internet-based video on demand services, podcasts and advertisements."
- **Not allowed:** CDs or DVDs, video games, TV or radio broadcast; remixing them or putting them in a music-only track;
  claiming them as your own or registering them on any rights management service (e.g. YouTube Content ID).
- What this means for the film: hackathon screening and online publication (web, social, video-on-demand) are covered.
  Do not broadcast the film on TV or radio, do not press it on a DVD, do not release the soundtrack on its own, and do not
  register it with Content ID.

**Mixkit Sound Effects Free License** — https://mixkit.co/license/#sfxFree (modal text: `https://mixkit.co/license/modal/sfxFree/`)
- Commercial and non-commercial; allowed in YouTube/social videos, ads, films and presentations, including CD/DVD and
  TV/radio broadcast.
- "You are licensed to use the Item to create an End Product that incorporates the Item as well as other things."
- **Not allowed:** redistributing an item on its own, as stock, in a tool or template; claiming it as your own or
  registering it on a rights management service.

Both are listed under Mixkit's User Terms (https://mixkit.co/terms/). Mixkit is part of Envato.

## Music used

| Title | Author | Mixkit id | Source (download) | Licence | Downloaded |
|---|---|---|---|---|---|
| Cat Walk | Arulo | 371 | https://assets.mixkit.co/music/371/371.mp3 (listed on https://mixkit.co/free-stock-music/tag/fashion/) | Mixkit Stock Music Free License | 14 Dec 2026 |

How it is used: 130 BPM, film = track from bar 4 (7.09 s) to the downbeat of bar 52, plus an echo tail of that beat. It
is edited within the film only (no internal cuts) and mixed under sound effects.

## Sound effects used

All from https://mixkit.co/free-sound-effects/ (Mixkit does not credit individual authors for these items). Download
URL pattern: `https://assets.mixkit.co/active_storage/sfx/<id>/<id>.wav`. Licence: Mixkit Sound Effects Free License.
Downloaded 14 Dec 2026.

| Id | Title (Mixkit) | Where in the film (cue list: `src/app/internal/film/lib/timeline.ts`) |
|---|---|---|
| 786 | Cinematic suspense swell | opening atmosphere, very low |
| 2902 | Movie impact intro presentation | wordmark reveal; the collection on drop 2 |
| 1489 | Air woosh | camera moves between scenes (product, studio, contact sheet, break, portfolio) |
| 2568 | Cool interface click tone | the pointer's clicks on real controls |
| 1898 | Cloth slide out | a fabric lands on the garment (adras on the flat; the atlas trim) |
| 790 | Cinematic trailer riser | into the drop and into drop 2 |
| 2903 | Movie whoosh impact presentation | the 3D garment appears (drop) |
| 1107 | Page forward single chime | the AI review arrives |
| 2520 | High tech bleep confirmation | the approval is recorded |
| 2619 | UI zoom out | desktop → phone |
| 2900 | Movie logo intro impact | final brand sound |

## Auditioned, not used

Measured with `scripts/film-audio-analyze.mjs` (tempo, beat grid, per-bar band energy) and ffmpeg (EBU R128 loudness,
loudness range, mid/side width). All Mixkit Stock Music Free License, downloaded 14 Dec 2026 to the same folder:

| Id | Title | Author | Tempo | Why not |
|---|---|---|---|---|
| 623 | Deep Urban | Eugenio Mininni | 124 BPM | first drop at 15 s, break at 70–114 s: the arc would need internal cuts (kept as the alternate) |
| 130 | Tech House vibes | Alejandro Magaña (A. M.) | 122 BPM | one long groove, no build or break to cut the story to; narrow stereo |
| 132 | Hazy After Hours | Alejandro Magaña (A. M.) | 121 BPM | flat structure after bar 8 |
| 162 | Minimal Techno 01 | Alejandro Magaña (A. M.) | 128 BPM | flat structure |
| 160 | Minimal Emotion | Alejandro Magaña (A. M.) | 128 BPM | one 1-bar break only |
| 631 | This Is Seeb Haus | Eugenio Mininni | 128 BPM | 33 s intro before the drop; LRA 2.8 (no dynamics) |
| 744 | House 02 | Lily J | 123 BPM | groove from bar 4 to the end, no arc |
| 770 | Autofahren | Mauro Urbina | 116 BPM | 30 s intro; narrow stereo |
| 201 | Swish Swed | Arulo | half-time feel | tempo ambiguous at 60/120 |
| 190 | Electro Dreams | Arulo | half-time feel | tempo ambiguous |
| 661 | Fashion 01 | Francisco Alvear | half-time feel | tempo ambiguous |
| 134 | Deep Techno Ambience | Alejandro Magaña (A. M.) | 83 BPM | too slow |
| 114 | Kodama Night Town | Alejandro Magaña (A. M.) | 68 BPM | too slow |

The choice was made by measurement and structure; a person should listen to the final mix before it is published.
Pixabay (also suggested by the brief) refused automated access (HTTP 403), so no Pixabay item is used.
