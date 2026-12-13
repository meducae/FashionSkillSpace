"use client";
/**
 * A rendered version preview (transparent WebP: garment + contact shadow) on the stage ground, so every thumbnail
 * reads as a miniature of the studio stage (design-system §11, "Version preview tiles").
 * Loading: the ground itself, pulsing only when motion is allowed. A failed image is not a user-facing error:
 * the caller's fallback (the version's exact colour strip) is shown instead. Key the component by `src`.
 */
import { useCallback, useState, type ReactNode } from "react";
import { cx } from "@/ui/cx";

const LIFT = "radial-gradient(ellipse 60% 55% at 50% 42%, var(--a-viewport-lift), transparent 72%)";

export function PreviewImage({ src, fallback, className }: { src: string; fallback: ReactNode; className?: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  // An image can finish loading before hydration attaches onLoad; read its state when the element mounts.
  const settle = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete) setStatus(img.naturalWidth > 0 ? "ready" : "error");
  }, []);

  if (status === "error") return <>{fallback}</>;
  return (
    <span
      className={cx("relative flex h-full w-full items-center justify-center bg-viewport", className)}
      style={{ backgroundImage: LIFT }}
    >
      {status === "loading" && <span aria-hidden className="absolute inset-0 bg-viewport-lift/40 motion-safe:animate-pulse" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- immutable blob previews behind authz */}
      <img
        ref={settle}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={() => setStatus("ready")}
        onError={() => setStatus("error")}
        className={cx(
          "relative h-[86%] w-full object-contain transition-opacity duration-(--a-dur-2) ease-atelier-out",
          status === "ready" ? "opacity-100" : "opacity-0",
        )}
        style={{ objectPosition: "50% 45%" }}
      />
    </span>
  );
}
