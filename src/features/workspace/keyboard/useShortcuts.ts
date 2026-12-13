"use client";
import { useEffect, useRef } from "react";
import { ALLOWED_WHILE_TYPING, detectPlatform, isTextEntryTarget, matchShortcut, type ShortcutCommand } from "./shortcuts";

/**
 * Document-level workspace shortcuts. Skips events already handled (defaultPrevented — e.g. the viewport canvas
 * handling F / 1–6 itself, or a focused widget), key repeats for toggles, and typing in text fields.
 * `enabled` is false while a modal dialog is open (the dialog owns the keyboard).
 */
export function useShortcuts(handler: (command: ShortcutCommand, event: KeyboardEvent) => boolean | void, enabled: boolean) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });

  useEffect(() => {
    if (!enabled) return;
    const platform = detectPlatform();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const command = matchShortcut(event, platform);
      if (!command) return;
      if (isTextEntryTarget(event.target) && !ALLOWED_WHILE_TYPING.has(command)) return;
      if (event.repeat && command !== "edit.undo" && command !== "edit.redo") {
        event.preventDefault();
        return;
      }
      const handled = ref.current(command, event);
      if (handled !== false) event.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
