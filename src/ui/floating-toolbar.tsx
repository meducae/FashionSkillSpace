"use client";
/**
 * FloatingToolbar & ContextualToolbar — softly rounded tool bars that float over the 3D viewport (redesign brief §11).
 *
 *   <FloatingToolbar aria-label="Tools">               the persistent tool set (orbit · pan · annotate · compare …)
 *     <ToggleButtonGroup variant="rail" …>…</ToggleButtonGroup>
 *     <ToolbarSeparator />
 *     <IconButton label="Undo" shortcut="mod+z" … />
 *   </FloatingToolbar>
 *
 *   <ContextualToolbar aria-label="Sleeve, left" isOpen={!!selection} contextKey={selection?.id}>
 *     …actions for the current selection only (only actions that really work)…
 *   </ContextualToolbar>
 *
 * Both are Toolbars: one Tab stop, arrow keys move between tools. Position them yourself (absolute in the viewport
 * container). `glass` (default) is the one selective-glass treatment (.ui-glass, solid under reduced transparency);
 * `glass={false}` gives a solid raised surface. Motion: 180 ms in, 120 ms out; with reduced motion Motion keeps
 * only the fade (MotionConfig reducedMotion="user" in providers).
 */
import { AnimatePresence, motion } from "motion/react";
import { composeRenderProps } from "react-aria-components";
import { cx } from "./cx";
import { Toolbar, type ToolbarProps } from "./toolbar";

export interface FloatingToolbarProps extends ToolbarProps {
  /** Selective glass over the viewport (default) or a solid raised surface. */
  glass?: boolean;
  /** Play the CSS entrance when it mounts (default true; ContextualToolbar animates with Motion instead). */
  animateIn?: boolean;
}

export function FloatingToolbar({ glass = true, animateIn = true, className, ...props }: FloatingToolbarProps) {
  return (
    <Toolbar
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          // Tools on floating bars are 38px (sm 32px) whatever the density: they sit over the stage, not in a panel.
          "w-fit gap-1 rounded-(--ui-r-toolbar) p-1.5 [--ui-h-md:38px] [--ui-h-sm:32px] [--ui-r-control:12px] pointer-coarse:[--ui-h-md:44px] pointer-coarse:[--ui-h-sm:40px]",
          // .ui-glass carries identity's glass tint, the 1px glass edge and the float shadow.
          glass ? "ui-glass" : "bg-(color:--ui-overlay-bg) shadow-[var(--ui-shadow-float)] ring-1 ring-[color:var(--ui-overlay-ring)]",
          animateIn && "animate-[ui-float-in_var(--a-dur-2)_var(--a-ease-out)]",
          cn,
        ),
      )}
    />
  );
}

export interface ContextualToolbarProps extends Omit<FloatingToolbarProps, "animateIn"> {
  /** Shown while there is something to act on (a selected part, a pinned note). */
  isOpen: boolean;
  /** Change it when the context changes (another part, another kind of object): the bar crossfades. */
  contextKey?: string | number;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export function ContextualToolbar({ isOpen, contextKey, ...props }: ContextualToolbarProps) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {isOpen ? (
        <motion.div
          key={contextKey ?? "context"}
          className="w-fit"
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.18, ease: EASE_OUT } }}
          exit={{ opacity: 0, y: 4, scale: 0.98, transition: { duration: 0.12, ease: EASE_OUT } }}
        >
          <FloatingToolbar {...props} animateIn={false} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
