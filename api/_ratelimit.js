// Battleground – shared rate limiter (per IP, per endpoint).
// Serverless functions don't share memory, so the counters live in Upstash Redis.
// Each endpoint gets its own counter, so portraits don't use up a player's fights:
//   api/fight.js    → checkRateLimit(req, "fight", 5)      5 fights a minute
//   api/portrait.js → checkRateLimit(req, "portrait", 10)  2 portraits per fight

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

// Without Redis keys (e.g. local dev before you've set Upstash up), rate limiting is off.
const redis = url && token ? new Redis({ url, token }) : null;

if (!redis) {
  console.warn("Rate limiting is OFF: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
}

// One limiter per endpoint, created the first time it's needed.
const limiters = new Map();

function getLimiter(name, perMinute) {
  if (!limiters.has(name)) {
    limiters.set(
      name,
      new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(perMinute, "1 m"),
        prefix: `battleground:${name}`,
      }),
    );
  }
  return limiters.get(name);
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
export async function checkRateLimit(req, name, perMinute) {
  if (!redis) return { ok: true };

  const { success, reset } = await getLimiter(name, perMinute).limit(getIp(req));
  if (success) return { ok: true };

  const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  return { ok: false, retryAfter };
}
