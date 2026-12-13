/**
 * next-intl request config (no locale routing). OWNER: lead.
 * Locale: cookie ATELIER_LOCALE → Accept-Language → "en".
 * Messages: every file in messages/<locale>/*.json becomes a top-level namespace named after the file
 * (messages/uz/workspace.json → t("workspace.…") / useTranslations("workspace")).
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, negotiateLocale, type AppLocale } from "./config";

type Messages = Record<string, unknown>;
const cache = new Map<AppLocale, Messages>();

/** Also used by pages that render a fixed locale (the bilingual uz + ru presentation, D-021). */
export async function loadMessages(locale: AppLocale): Promise<Messages> {
  if (process.env.NODE_ENV === "production" && cache.has(locale)) return cache.get(locale)!;
  const dir = path.join(process.cwd(), "messages", locale);
  const messages: Messages = {};
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  } catch {
    files = [];
  }
  for (const file of files) {
    const ns = file.slice(0, -".json".length);
    try {
      messages[ns] = JSON.parse(await readFile(path.join(dir, file), "utf8"));
    } catch (err) {
      // A broken namespace file must not take the whole app down; surface it in the server log.
      console.error(`[i18n] failed to load messages/${locale}/${file}:`, err);
    }
  }
  if (process.env.NODE_ENV === "production") cache.set(locale, messages);
  return messages;
}

export default getRequestConfig(async () => {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: AppLocale = isLocale(cookieLocale)
    ? cookieLocale
    : negotiateLocale((await headers()).get("accept-language"));
  const [messages, fallback] = await Promise.all([
    loadMessages(locale),
    locale === DEFAULT_LOCALE ? Promise.resolve(null) : loadMessages(DEFAULT_LOCALE),
  ]);
  return {
    locale,
    // Shallow per-namespace fallback to English so a missing translation never crashes a page.
    messages: fallback ? { ...fallback, ...messages } : messages,
    timeZone: "Asia/Tashkent",
    // One clock per request so server and client relative times agree (QA-028).
    now: new Date(),
    onError(error) {
      if (process.env.NODE_ENV !== "production") console.warn(`[i18n] ${error.message}`);
    },
    getMessageFallback({ namespace, key }) {
      return [namespace, key].filter(Boolean).join(".");
    },
  };
});
