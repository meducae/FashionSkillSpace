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
    case "network":
      return "signup.errors.network";
    default:
      return "signup.errors.unknown";
  }
}

/** Handle rules shared by the form and the live suggestion. Kept in step with the platform's signup schema. */
export const HANDLE_PATTERN = /^[a-z0-9](?:[a-z0-9.-]{1,28})[a-z0-9]$/;
export const PASSWORD_MIN = 10;

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k",
  қ: "q", л: "l", м: "m", н: "n", о: "o", ў: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x",
  ҳ: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

/** "Dilnoza Karimova" / "Дилноза Каримова" → "dilnoza.karimova" (a suggestion the person can edit). */
export function suggestHandle(name: string): string {
  const latin = name
    .toLowerCase()
    .split("")
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join("")
    .normalize("NFKD")
    .replace(/[̀-ͯʻʼ'’`]/g, "");
  return latin
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.{2,}/g, ".")
    .slice(0, 30)
    .replace(/\.+$/g, "");
}
