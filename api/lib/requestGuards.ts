import type { Context, MiddlewareHandler } from "hono";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const WINDOW_MS = 60_000;
const MAX_MUTATIONS = 240;
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientKey(c: Context) {
  return (
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim()
    || c.req.header("x-real-ip")?.trim()
    || "unknown"
  );
}

// Best-effort per-process guard for state-changing API calls:
// 1. reject explicit cross-site browser requests;
// 2. when Sec-Fetch-Site is unavailable, require a matching Origin host;
// 3. cap mutations per client IP per minute.
// The body-size limits and per-user business checks still provide the hard
// boundaries; this middleware is a cheap first line of defense.
export const guardMutations: MiddlewareHandler = async (c, next) => {
  if (!MUTATION_METHODS.has(c.req.method)) return next();

  if (c.req.header("sec-fetch-site") === "cross-site") {
    return c.json({ error: "Cross-site request rejected" }, 403);
  }

  const origin = c.req.header("origin");
  if (!c.req.header("sec-fetch-site") && origin) {
    try {
      const originHost = new URL(origin).host;
      const requestHost = c.req.header("host") ?? new URL(c.req.url).host;
      if (!requestHost || originHost !== requestHost) {
        return c.json({ error: "Origin not allowed" }, 403);
      }
    } catch {
      return c.json({ error: "Origin not allowed" }, 403);
    }
  }

  const key = clientKey(c);
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > MAX_MUTATIONS) {
    c.header("Retry-After", "60");
    return c.json({ error: "Too Many Requests" }, 429);
  }
  if (buckets.size > 5000) {
    for (const [bucketKey, value] of buckets) {
      if (value.resetAt <= now) buckets.delete(bucketKey);
    }
  }
  return next();
};
