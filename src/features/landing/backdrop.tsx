import Image from "next/image";
import type { CSSProperties } from "react";
import type { CampaignPhoto } from "./campaign";

/**
 * A graded campaign photograph as a band's atmosphere: full-bleed, grained, shaded so text on it keeps contrast.
 * Decorative (alt="") — the band's own heading carries the meaning.
 */
export function Backdrop({
  photo,
  position = "50% 50%",
  positionLg,
  shade,
}: {
  photo: CampaignPhoto;
  position?: string;
  /** Focal point from lg up, where the crop is wide and short (defaults to `position`). */
  positionLg?: string;
  shade: string;
}) {
  return (
    <div aria-hidden="true" className="a-grain pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image
        src={photo.src}
        alt=""
        fill
        sizes="100vw"
        placeholder={photo.blurDataURL ? "blur" : "empty"}
        blurDataURL={photo.blurDataURL}
        className="object-cover [object-position:var(--focus)] lg:[object-position:var(--focus-lg)]"
        style={{ "--focus": position, "--focus-lg": positionLg ?? position } as CSSProperties}
      />
      <div className="absolute inset-0" style={{ background: shade }} />
    </div>
  );
}
