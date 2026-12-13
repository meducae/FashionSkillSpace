"use client";
import { createTranslator, useLocale } from "next-intl";
import en from "./messages/en/engine.json";
import ru from "./messages/ru/engine.json";
import uz from "./messages/uz/engine.json";
const dictionaries = {en, ru, uz};
export function useEngineLabels() {
  const locale = useLocale() as keyof typeof dictionaries;
  return createTranslator({locale, messages:dictionaries[locale] ?? en});
}
