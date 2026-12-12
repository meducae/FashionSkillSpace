/**
 * Editorial photographs from atelier-identity's manifest (public/images/images.json: CC0, The Met Open Access).
 * Alt text and captions are translated in common.json; captions name the source and licence and sit under the image
 * in mono (design-system §9). Never rounded, never filtered.
 */
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import manifest from "../../../public/images/images.json";
import { cx } from "@/features/shell/editorial";

export type EditorialImageKey =
  | "robeIkat"
  | "ensembleIkat"
  | "coatChoga"
  | "suzaniHanging"
  | "suzaniCover"
  | "robeFrancaise"
  | "vestEmbroidered";

interface ManifestImage {
  src: string;
  width: number;
  height: number;
  blurDataURL?: string;
  altKey: string;
  captionKey: string;
}

function findImage(key: EditorialImageKey): ManifestImage | null {
  const images = manifest.images as Partial<Record<EditorialImageKey, ManifestImage>>;
  return images[key] ?? null;
}

export async function EditorialFigure({
  image,
  sizes,
  aspect,
  fit = "cover",
  position = "center 30%",
  priority = false,
  tone = "paper",
  className,
}: {
  image: EditorialImageKey;
  sizes: string;
  /** CSS aspect-ratio for the frame; omit to keep the photograph's own proportions. */
  aspect?: string;
  fit?: "cover" | "contain";
  position?: string;
  priority?: boolean;
  tone?: "paper" | "studio";
  className?: string;
}) {
  const img = findImage(image);
  if (!img) return null;
  const t = await getTranslations("common.images");
  const alt = t(`${image}.alt`);
  const caption = t(`${image}.caption`);
  return (
    <figure className={cx("flex flex-col", className)}>
      <div
        className={cx("relative w-full overflow-hidden", tone === "paper" ? "bg-surface-2" : "bg-surface")}
        style={{ aspectRatio: aspect ?? `${img.width} / ${img.height}` }}
      >
        <Image
          src={img.src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          placeholder={img.blurDataURL ? "blur" : "empty"}
          blurDataURL={img.blurDataURL}
          className={fit === "cover" ? "object-cover" : "object-contain"}
          style={{ objectPosition: position }}
        />
      </div>
      <figcaption className="mt-2 font-mono text-ui-xs text-ink-3">{caption}</figcaption>
    </figure>
  );
}
