"""
Generate src/icons/glyphs.ts from Phosphor Icons (MIT) + ATELIER custom glyphs.  OWNER: atelier-identity.

  # 1. fetch the exact Phosphor release without installing it:
  #    curl -sL https://registry.npmjs.org/@phosphor-icons/core/-/core-2.1.1.tgz | tar -xz -C /tmp/phosphor
  # 2. python3 -I src/icons/tools/generate.py /tmp/phosphor/package/assets > src/icons/glyphs.ts

Rules: semantic names (what the control means), never visual names. Phosphor "regular" (stroke 16/256) is used
at 16 and 20 px, "light" (stroke 12/256) at 24 px+, so the rendered stroke stays ~1.0-1.25 px at every size.
Custom glyphs are drawn on Phosphor's 256 grid as round-capped strokes of the same weights and are only used
where Phosphor has no fitting metaphor (dress form, fabric, pattern piece, orbit, AI).
"""
import os, re, sys

PHOSPHOR = {
    # workspace tools and viewport
    "navigate": "cursor", "pan": "hand-grabbing", "zoom-in": "magnifying-glass-plus",
    "zoom-out": "magnifying-glass-minus", "frame": "frame-corners", "annotate": "map-pin-plus", "pin": "map-pin",
    "compare": "square-split-horizontal", "compare-toggle": "swap", "layers": "stack", "parts": "tree-structure",
    "swatch": "swatches", "color": "palette", "eyedropper": "eyedropper", "hanger": "coat-hanger",
    "look": "coat-hanger", "garment": "t-shirt", "dress": "dress", "accessory": "handbag", "shoe": "sneaker",
    "library": "books", "camera": "camera", "views": "camera", "light": "lightbulb", "environment": "sun",
    "background": "selection-background", "grid": "grid-four", "visible": "eye", "hidden": "eye-slash",
    "lock": "lock", "unlock": "lock-open", "cube": "cube", "measure": "ruler", "needle": "needle",
    "scissors": "scissors", "yarn": "yarn", "contrast": "circle-half", "image": "image",
    # versions, review, evidence
    "history": "clock-counter-clockwise", "timeline": "film-strip", "version": "git-commit",
    "alternative": "git-branch", "adopt": "git-merge", "restore": "arrow-counter-clockwise",
    "approve": "seal-check", "verified": "seal-check", "evidence": "certificate", "request-changes": "note-pencil",
    "comment": "chat-circle", "note": "chat-teardrop-text", "fit-note": "ruler", "resolve": "check-circle",
    "brief": "file-text", "house": "buildings", "mentor": "graduation-cap",
    # generic actions
    "undo": "arrow-u-up-left", "redo": "arrow-u-up-right", "save": "floppy-disk", "upload": "upload-simple",
    "download": "download-simple", "export": "export", "share": "share-network", "link": "link-simple",
    "external-link": "arrow-square-out", "trash": "trash", "edit": "pencil-simple", "copy": "copy",
    "user": "user", "team": "users-three", "search": "magnifying-glass", "filter": "funnel-simple",
    "sliders": "sliders-horizontal", "settings": "gear-six", "close": "x", "more": "dots-three",
    "more-vertical": "dots-three-vertical", "plus": "plus", "minus": "minus", "check": "check",
    "chevron-down": "caret-down", "chevron-up": "caret-up", "chevron-left": "caret-left",
    "chevron-right": "caret-right", "arrow-left": "arrow-left", "arrow-right": "arrow-right",
    "arrow-up-right": "arrow-up-right", "info": "info", "warning": "warning", "error": "warning-octagon",
    "success": "check-circle", "grip": "dots-six-vertical", "offline": "cloud-slash", "keyboard": "keyboard",
    "menu": "list", "panel-left": "sidebar-simple", "panel-right": "sidebar-simple", "globe": "globe-simple",
    "calendar": "calendar-blank", "clock": "clock", "sign-in": "sign-in", "sign-out": "sign-out",
    "play": "play", "pause": "pause", "bell": "bell-simple",
}
FLIP = {"panel-right"}

def pinked_square():
    # fabric swatch: straight top/left edges, pinking-shear zigzag on the right and bottom edges
    x0, y0, x1, y1, a, n = 40, 40, 208, 208, 12, 7
    pts = [(x0, y0), (x1, y0)]
    step = (y1 - y0) / n
    for i in range(n):
        pts.append((x1 + a, y0 + step * (i + 0.5)))
        pts.append((x1, y0 + step * (i + 1)))
    for i in range(n):
        pts.append((x1 - step * (i + 0.5), y1 + a))
        pts.append((x1 - step * (i + 1), y1))
    pts.append((x0, y0))
    d = "M" + " L".join(f"{x:g} {y:g}" for x, y in pts)
    return d + " M80 168 L168 80 M80 120 L120 80"

CUSTOM = {
    # dress form: neck knob, torso, waist, hip line, pole and base
    "dress-form": ("M116 24 H140 M128 24 V40 M100 40 H156 C188 48 196 76 184 100 C176 116 160 124 160 140 "
                   "C160 154 172 164 176 176 H80 C84 164 96 154 96 140 C96 124 80 116 72 100 C60 76 68 48 100 40 Z "
                   "M128 176 V224 M92 232 H164"),
    # fabric swatch with pinked edges and a twill hint
    "fabric": pinked_square(),
    # flat pattern piece: bodice block, notch on the side seam, grain line with arrowheads
    "pattern": ("M72 32 H148 L164 68 L212 84 L204 224 H52 L60 112 Z M204 140 L188 148 L204 156 "
                "M120 92 V188 M104 108 L120 92 L136 108 M104 172 L120 188 L136 172"),
    # orbit (custom): a sphere with a tilted ring passing in front of it and a direction arrow
    "orbit": "M76 132 A52 52 0 1 0 180 132 A52 52 0 1 0 76 132 Z M221.1 88.6 L229.3 92.7 L234.3 98.1 L236.2 104.4 L234.7 111.6 L230.0 119.5 L222.2 127.7 L211.5 136.0 L198.3 144.2 L183.0 152.1 L166.0 159.3 L147.8 165.7 L129.1 171.1 L110.3 175.3 L92.0 178.2 L74.8 179.6 L59.3 179.7 L45.8 178.2 L34.9 175.4 L26.7 171.3 L21.7 165.9 L19.8 159.6 L21.3 152.4 L26.0 144.5 M233.4 111.5 L221.1 88.6 L246.9 85.0",
    # AI marker: the letters A and I, as in the mono face — explicit, never a sparkle
    "ai": "M40 200 L92 56 L144 200 M60 148 H124 M188 56 V200 M164 56 H212 M164 200 H212",
}

def path_d(svg):
    m = re.findall(r'<path d="([^"]+)"', svg)
    if len(m) != 1:
        raise SystemExit(f"expected one path, got {len(m)}")
    return m[0]

def main(assets):
    out = []
    out.append("/* GENERATED by src/icons/tools/generate.py — do not edit by hand. */")
    out.append("/* Phosphor Icons 2.1.1 (MIT, © Phosphor Icons — see src/icons/LICENSE-phosphor.txt) + ATELIER custom glyphs. */")
    out.append("export type Glyph = { r: string; l: string; flip?: true } | { s: string };")
    out.append("export const glyphs = {")
    for name in sorted(set(PHOSPHOR) | set(CUSTOM)):
        if name in CUSTOM:
            out.append(f'  "{name}": {{ s: "{CUSTOM[name]}" }},')
            continue
        src = PHOSPHOR[name]
        r = path_d(open(os.path.join(assets, "regular", f"{src}.svg")).read())
        l = path_d(open(os.path.join(assets, "light", f"{src}-light.svg")).read())
        flip = ", flip: true" if name in FLIP else ""
        out.append(f'  "{name}": {{ r: "{r}", l: "{l}"{flip} }},')
    out.append("} satisfies Record<string, Glyph>;")
    out.append("")
    out.append("/** Phosphor source name for every semantic name (documentation and the style guide). */")
    out.append("export const glyphSource: Record<keyof typeof glyphs, string> = {")
    for name in sorted(set(PHOSPHOR) | set(CUSTOM)):
        out.append(f'  "{name}": "{"atelier:custom" if name in CUSTOM else "phosphor:" + PHOSPHOR[name]}",')
    out.append("};")
    print("\n".join(out))

if __name__ == "__main__":
    main(sys.argv[1])
