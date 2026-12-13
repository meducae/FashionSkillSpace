import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/features/shell/editorial";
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
  frameClassName,
}: {
  photo: CampaignPhoto;
  position?: string;
  /** Focal point from lg up, where the crop is wide and short (defaults to `position`). */
  positionLg?: string;
  shade: string;
  /**
   * Sizes the photograph's frame inside the band (default: the band itself). A frame wider than the band, clipped,
   * moves a centred subject sideways — the only way to place it when the photo already fills the band's width.
   */
  frameClassName?: string;
}) {
  return (
    <div aria-hidden="true" className="a-grain pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className={cx("absolute inset-0", frameClassName)}>
        <Image
          src={photo.src}
          alt=""
          fill
          sizes={frameClassName ? "150vw" : "100vw"}
          placeholder={photo.blurDataURL ? "blur" : "empty"}
          blurDataURL={photo.blurDataURL}
          className="object-cover [object-position:var(--focus)] lg:[object-position:var(--focus-lg)]"
          style={{ "--focus": position, "--focus-lg": positionLg ?? position } as CSSProperties}
        />
      </div>
      <div className="absolute inset-0" style={{ background: shade }} />
    </div>
  );
}
