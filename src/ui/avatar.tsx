"use client";
/**
 * Avatar & AvatarStack (presence).
 * Colour identity uses the presence tokens: presenceIndex(userId) gives the SAME colour for a person everywhere
 * (avatar ring, 3D cursor/pin, note marker), so collaborators can be told apart at a glance.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cx } from "./cx";

export type PresenceIndex = 1 | 2 | 3 | 4 | 5 | 6;

/** Stable 1..6 from a user id (FNV-1a). */
export function presenceIndex(userId: string): PresenceIndex {
  let h = 0x811c9dc5;
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (((h >>> 0) % 6) + 1) as PresenceIndex;
}

const RING: Record<PresenceIndex, string> = {
  1: "ring-presence-1",
  2: "ring-presence-2",
  3: "ring-presence-3",
  4: "ring-presence-4",
  5: "ring-presence-5",
  6: "ring-presence-6",
};
const FILL: Record<PresenceIndex, string> = {
  1: "bg-presence-1",
  2: "bg-presence-2",
  3: "bg-presence-3",
  4: "bg-presence-4",
  5: "bg-presence-5",
  6: "bg-presence-6",
};

/** Class names for a person's presence colour, for features that draw their own markers. */
export function presenceClasses(userId: string) {
  const i = presenceIndex(userId);
  return { ring: RING[i], fill: FILL[i], index: i };
}

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
const SIZE: Record<AvatarSize, string> = {
  xs: "size-4 text-[7px]",
  sm: "size-5 text-[8px]",
  md: "size-6 text-[9px]",
  lg: "size-8 text-[11px]",
  xl: "size-12 text-[15px]",
};

/** Overlap in a credits stack, proportional to size so initials stay legible. */
const OVERLAP: Record<AvatarSize, string> = { xs: "-ml-0.5", sm: "-ml-1", md: "-ml-1.5", lg: "-ml-2", xl: "-ml-3" };

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "·";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + last).toUpperCase();
}

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  /** User id: when `present`, draws the person's presence ring. */
  userId?: string;
  present?: boolean;
  /** In a stack: a ring in the page colour separates overlapping avatars (instead of the hairline). */
  stacked?: boolean;
  className?: string;
}

export function Avatar({ name, src, size = "md", userId, present = false, stacked = false, className }: AvatarProps) {
  // Remember which URL failed, so a new `src` gets a fresh attempt.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src && failedSrc !== src;
  const ring =
    present && userId
      ? cx("ring-2 ring-offset-1 ring-offset-bg", RING[presenceIndex(userId)])
      : stacked
        ? "ring-2 ring-bg"
        : "ring-1 ring-line";
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cx(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-pill bg-surface-2 font-text font-semibold tracking-wide text-ink-2 select-none",
        SIZE[size],
        ring,
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- avatars are tiny, user-supplied, served via /api/blobs
        <img src={src} alt="" className="size-full object-cover" onError={() => setFailedSrc(src)} />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}

export interface AvatarStackUser {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface AvatarStackProps {
  users: AvatarStackUser[];
  /** Max avatars before "+N". */
  max?: number;
  size?: AvatarSize;
  /** Draw presence rings (live collaborators). */
  presence?: boolean;
  /** Accessible name of the group, e.g. "In this project now". */
  label: string;
  className?: string;
}

export function AvatarStack({ users, max = 4, size = "md", presence = false, label, className }: AvatarStackProps) {
  const t = useTranslations("ui.avatar");
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  return (
    // Presence rings never overlap (each person's colour must read on its own); credits overlap compactly.
    <div role="group" aria-label={label} className={cx("flex items-center", presence && "gap-1.5", className)}>
      {shown.map((u, i) => (
        <Avatar
          key={u.id}
          name={u.name}
          src={u.avatarUrl}
          userId={u.id}
          present={presence}
          stacked={!presence}
          size={size}
          className={!presence && i > 0 ? OVERLAP[size] : undefined}
        />
      ))}
      {rest > 0 ? (
        <span
          role="img"
          aria-label={t("more", { count: rest })}
          className={cx(
            "relative inline-flex shrink-0 items-center justify-center rounded-pill bg-surface-2 font-text font-semibold text-ink-2 tabular-nums",
            presence ? "ring-1 ring-line" : cx(OVERLAP[size], "ring-2 ring-bg"),
            SIZE[size],
          )}
        >
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
