/**
 * Studio dialogs never grow taller than the screen below their top offset (Modal's pt-[12vh] + p-4): the body scrolls
 * inside and the footer with the primary action stays in view, on phones and in short windows.
 */
export const DIALOG_FIT = "flex max-h-[calc(100dvh-12vh-1rem)] flex-col";
