// Battleground – shared rate limiter: 5 requests per minute per IP.
// Serverless functions don't share memory, so the counter lives in Upstash Redis.
// Stage 5's api/portrait.js should use this too.

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

// Without Redis keys (e.g. local dev before you've set Upstash up), the limiter is off.
const ratelimit =
  url && token
    ? new Ratelimit({
        redis: new Redis({ url, token }),
        limiter: Ratelimit.slidingWindow(5, "1 m"),
        prefix: "battleground",
      })
    : null;

if (!ratelimit) {
  console.warn("Rate limiting is OFF: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
}

// Vercel puts the visitor's IP first in x-forwarded-for.
function getIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress ?? "unknown";
}

// Returns { ok: true } or { ok: false, retryAfter } (seconds until they can try again).
export async function checkRateLimit(req) {
  if (!ratelimit) return { ok: true };

  const { success, reset } = await ratelimit.limit(getIp(req));
  if (success) return { ok: true };

  const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  return { ok: false, retryAfter };
}
