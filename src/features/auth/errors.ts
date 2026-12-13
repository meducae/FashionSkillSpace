/** Maps platform error codes to the auth namespace's message keys (unknown codes fall back to the generic line). */
export function signInErrorKey(code: string): string {
  switch (code) {
    case "invalid_credentials":
    case "unauthorized":
      return "signin.errors.invalid";
    case "rate_limited":
      return "signin.errors.rateLimited";
    case "network":
      return "signin.errors.network";
    default:
      return "signin.errors.unknown";
  }
}

export function signUpErrorKey(code: string): string {
  switch (code) {
    case "handle_taken":
      return "signup.errors.handleTaken";
    case "email_taken":
      return "signup.errors.emailTaken";
    case "validation_failed":
    case "invalid_input":
      return "signup.errors.invalid";
    case "rate_limited":
      return "signup.errors.rateLimited";
    case "network":
      return "signup.errors.network";
    default:
      return "signup.errors.unknown";
  }
}

/** Handle and password rules come from the platform's shared input schemas (src/contracts/api.ts). */
export { HANDLE_RE as HANDLE_PATTERN } from "@/contracts/api";
/** Mirrors passwordSchema's minimum in src/contracts/api.ts. */
export const PASSWORD_MIN = 10;

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k",
  қ: "q", л: "l", м: "m", н: "n", о: "o", ў: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x",
  ҳ: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

/** "Dilnoza Karimova" / "Дилноза Каримова" → "dilnoza-karimova" (a suggestion the person can edit). */
export function suggestHandle(name: string): string {
  const latin = name
    .toLowerCase()
    .split("")
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u02bb\u02bc'\u2019`]/g, "");
  return latin
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/g, "");
}

type AuthT = {
  (key: string, values?: Record<string, string | number>): string;
  has: (key: string) => boolean;
};

/** Translate a server-side zod issue for one field into the auth namespace's words (never zod's English text). */
export function fieldIssueMessage(t: AuthT, field: string, code: string): string {
  if (field === "password" && code === "too_small") return t("field.tooShort", { min: PASSWORD_MIN });
  if (field === "handle") return t("field.handleFormat");
  if (field === "email" && (code === "invalid_format" || code === "too_big")) return t("field.invalidEmail");
  if (field === "name" && code === "too_small") return t("field.required");
  return t.has(`fieldError.${code}`) ? t(`fieldError.${code}`) : t("fieldError.default");
}

export function translateFieldIssues(t: AuthT, issues: Record<string, string>): Record<string, string[]> {
  return Object.fromEntries(Object.entries(issues).map(([field, code]) => [field, [fieldIssueMessage(t, field, code)]]));
}
