import { describe, expect, it } from "vitest";
import { readFieldIssues } from "./api";
import { fieldIssueMessage, suggestHandle } from "./errors";
import { HANDLE_RE } from "@/contracts/api";

describe("readFieldIssues", () => {
  it("reads the platform's zod issue array (first issue per field wins)", () => {
    expect(
      readFieldIssues([
        { path: "password", code: "too_small", message: "Too small: expected string to have >=10 characters" },
        { path: "password", code: "too_big", message: "x" },
        { path: "links.0.url", code: "invalid_format", message: "x" },
      ]),
    ).toEqual({ password: "too_small", links: "invalid_format" });
  });

  it("ignores anything that is not an issue array", () => {
    expect(readFieldIssues({ fieldErrors: { email: ["bad"] } })).toEqual({});
    expect(readFieldIssues(null)).toEqual({});
    expect(readFieldIssues([{ path: "", code: "x" }, "nope", { code: "too_small" }])).toEqual({});
  });
});

describe("fieldIssueMessage", () => {
  const messages: Record<string, string> = {
    "field.tooShort": "short {min}",
    "field.handleFormat": "handle format",
    "field.invalidEmail": "bad email",
    "field.required": "required",
    "fieldError.too_big": "too long",
    "fieldError.default": "invalid",
  };
  const t = Object.assign((key: string, values?: Record<string, string | number>) =>
    (messages[key] ?? key).replace("{min}", String(values?.min ?? "")), { has: (key: string) => key in messages });

  it("uses field-specific wording where it helps", () => {
    expect(fieldIssueMessage(t, "password", "too_small")).toBe("short 10");
    expect(fieldIssueMessage(t, "handle", "invalid_format")).toBe("handle format");
    expect(fieldIssueMessage(t, "email", "invalid_format")).toBe("bad email");
  });

  it("falls back to the code, then to a generic message", () => {
    expect(fieldIssueMessage(t, "title", "too_big")).toBe("too long");
    expect(fieldIssueMessage(t, "title", "not_multiple_of")).toBe("invalid");
  });
});

describe("suggestHandle", () => {
  it("transliterates Uzbek/Russian Cyrillic and strips okina/apostrophes", () => {
    expect(suggestHandle("Дилноза Каримова")).toBe("dilnoza-karimova");
    expect(suggestHandle("Gʻulom Oʻrinboyev")).toBe("gulom-orinboyev");
    expect(suggestHandle("  Aziz   Rahimov  ")).toBe("aziz-rahimov");
  });

  it("produces handles the platform accepts", () => {
    for (const name of ["Дилноза Каримова", "Gʻulom Oʻrinboyev", "Anna-Maria O'Neil", "Ли"]) {
      const h = suggestHandle(name);
      if (h.length >= 3) expect(HANDLE_RE.test(h)).toBe(true);
    }
  });
});
