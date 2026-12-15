import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { guardMutations } from "./requestGuards";

function createApp() {
  const app = new Hono();
  app.use("/api/trpc/*", guardMutations);
  app.post("/api/trpc/test", (c) => c.json({ ok: true }));
  app.get("/api/trpc/test", (c) => c.json({ ok: true }));
  return app;
}

describe("guardMutations", () => {
  it("rejects explicit cross-site mutations", async () => {
    const response = await createApp().request("/api/trpc/test", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site", "x-forwarded-for": "198.51.100.10" },
    });
    expect(response.status).toBe(403);
  });

  it("rejects a mismatched origin when Sec-Fetch-Site is absent", async () => {
    const response = await createApp().request("http://app.example/api/trpc/test", {
      method: "POST",
      headers: { origin: "http://evil.example", "x-forwarded-for": "198.51.100.11" },
    });
    expect(response.status).toBe(403);
  });

  it("allows same-host origins and non-browser callers", async () => {
    const sameOrigin = await createApp().request("http://app.example/api/trpc/test", {
      method: "POST",
      headers: { origin: "http://app.example", "x-forwarded-for": "198.51.100.12" },
    });
    expect(sameOrigin.status).toBe(200);
    const noOrigin = await createApp().request("http://app.example/api/trpc/test", {
      method: "POST",
      headers: { "x-forwarded-for": "198.51.100.13" },
    });
    expect(noOrigin.status).toBe(200);
  });

  it("does not rate limit reads", async () => {
    const response = await createApp().request("/api/trpc/test", {
      method: "GET",
      headers: { "x-forwarded-for": "198.51.100.14" },
    });
    expect(response.status).toBe(200);
  });
});
