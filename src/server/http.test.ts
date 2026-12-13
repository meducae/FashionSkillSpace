import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError } from "./errors";
import { errorResponse, isAllowedOrigin, parseId, readBodyLimited, readJson } from "./http";

const req = (headers: Record<string, string>, body?: BodyInit) =>
  new Request("http://127.0.0.1:3006/api/x", { method: "POST", headers, body, duplex: "half" } as RequestInit);

describe("origin check", () => {
  it("accepts same origin, refuses others and null", () => {
    expect(isAllowedOrigin(req({ origin: "http://127.0.0.1:3006", host: "127.0.0.1:3006" }))).toBe(true);
    expect(isAllowedOrigin(req({ origin: "https://evil.example", host: "127.0.0.1:3006" }))).toBe(false);
    expect(isAllowedOrigin(req({ origin: "null" }))).toBe(false);
  });
  it("without Origin, only same-origin fetch metadata or non-browser clients pass", () => {
    expect(isAllowedOrigin(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isAllowedOrigin(req({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(isAllowedOrigin(req({}))).toBe(true);
  });
});

describe("input limits", () => {
  it("refuses a declared oversize body before reading it", async () => {
    await expect(readBodyLimited(req({ "content-length": "999999" }, "x"), 10)).rejects.toMatchObject({ code: "payload_too_large" });
  });
  it("counts bytes of a streamed body without Content-Length", async () => {
    const stream = new ReadableStream({
      start(c) {
        for (let i = 0; i < 5; i++) c.enqueue(new Uint8Array(1024));
        c.close();
      },
    });
    await expect(readBodyLimited(req({}, stream), 2048)).rejects.toMatchObject({ code: "payload_too_large" });
  });
  it("validates JSON with zod and maps errors to ApiError codes", async () => {
    const schema = z.object({ a: z.number() }).strict();
    await expect(readJson(req({ "content-type": "text/plain" }, "{}"), schema)).rejects.toMatchObject({ code: "unsupported_media_type" });
    await expect(readJson(req({ "content-type": "application/json" }, "{"), schema)).rejects.toMatchObject({ code: "invalid_json" });
    await expect(readJson(req({ "content-type": "application/json" }, '{"a":"x"}'), schema)).rejects.toMatchObject({ code: "invalid_input" });
    expect(await readJson(req({ "content-type": "application/json" }, '{"a":1}'), schema)).toEqual({ a: 1 });
  });
  it("rejects malformed ids", () => {
    expect(parseId("p-tola_1")).toBe("p-tola_1");
    for (const bad of ["", "../x", "a/b", "x".repeat(65), "-lead"]) expect(() => parseId(bad)).toThrow(AppError);
  });
});

describe("error responses", () => {
  it("maps AppError, coded errors and unknown errors", async () => {
    const r1 = errorResponse(new AppError("version_conflict", "moved", { headVersionId: "v2" }));
    expect(r1.status).toBe(409);
    expect(await r1.json()).toEqual({ error: { code: "version_conflict", message: "moved", details: { headVersionId: "v2" } } });
    const coded = Object.assign(new Error("ai down"), { code: "ai_unavailable", status: 503 });
    expect(errorResponse(coded).status).toBe(503);
    const sqlite = Object.assign(new Error("SQLITE_CONSTRAINT"), { code: "SQLITE_CONSTRAINT" });
    const r3 = errorResponse(sqlite);
    expect(r3.status).toBe(500);
    expect(await r3.json()).toEqual({ error: { code: "internal", message: "internal error" } });
  });
});
