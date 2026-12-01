// Battleground – POST /api/portrait
// Body: { name: string }
// Success: 200 { image: "data:image/webp;base64,..." }
// Errors (two separate cases, so the page can show the right placeholder):
//   422 { error: "moderation_blocked", message }  OpenAI's safety system refused. Retrying won't help.
//   5xx { error: "image_failed", message }        Anything else (timeout, outage...). Retrying can work.

import OpenAI from "openai";
import { buildPortraitPrompt } from "./_art-style.js";
import { checkRateLimit } from "./_ratelimit.js";

const MAX_NAME_LENGTH = 50; // same limit as app.js and api/fight.js

// Images are the app's main cost. "medium" quality costs more than "low", but "low" lost
// too much detail: fighters came out generic instead of looking like themselves.
// Set it back to "low" to save money.
const IMAGE_MODEL = "gpt-image-1-mini";
const IMAGE_SIZE = "1024x1024";
const IMAGE_QUALITY = "medium";

// Error codes OpenAI uses when its safety system blocks an image prompt.
const MODERATION_CODES = new Set([
  "moderation_blocked",
  "content_policy_violation",
  "image_content_policy_violation",
]);

// Created on first use: `new OpenAI()` throws straight away if OPENAI_API_KEY is missing,
// and we want that to become a friendly error, not a crashed function.
let client = null;

function cleanName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

function imageFailed(res, status, message) {
  return res.status(status).json({ error: "image_failed", message });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed", message: "Use POST to request a portrait." });
  }

  const name = cleanName(req.body?.name);
  if (!name) {
    return res.status(400).json({
      error: "invalid_name",
      message: `That name won't fit in the camera frame! Keep it to ${MAX_NAME_LENGTH} characters.`,
    });
  }

  // ---- Rate limit (10 portraits per minute per IP = 5 fights) ----
  try {
    const limit = await checkRateLimit(req, "portrait", 10);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return imageFailed(res, 429, "Whoa, slow down, champ! Try again in a minute.");
    }
  } catch (error) {
    // If Redis is down, let it through. The OpenAI spend limit is the real safety net.
    console.error("Rate limit check failed:", error);
  }

  // ---- Draw the portrait ----
  try {
    client ??= new OpenAI();

    const result = await client.images.generate({
      model: IMAGE_MODEL,
      prompt: buildPortraitPrompt(name),
      size: IMAGE_SIZE,
      quality: IMAGE_QUALITY,
      output_format: "webp",
      output_compression: 70, // smaller download, still looks good
      n: 1,
    });

    // GPT image models always return the image as base64.
    const b64 = result.data?.[0]?.b64_json;
    if (!b64) {
      console.error("OpenAI returned no image data.");
      return imageFailed(res, 502, "The camera crew came back empty-handed.");
    }

    return res.status(200).json({ image: `data:image/webp;base64,${b64}` });
  } catch (error) {
    // Case 1: blocked by OpenAI's safety system. Its own error, so the page shows "blocked by the ref".
    if (error instanceof OpenAI.APIError && MODERATION_CODES.has(error.code)) {
      console.warn(`Portrait blocked by moderation for "${name}".`);
      return res.status(422).json({
        error: "moderation_blocked",
        message: "Portrait blocked by the ref.",
      });
    }

    // Case 2: everything else is a generic, retryable failure.
    if (error instanceof OpenAI.RateLimitError) {
      console.error("OpenAI rate limit:", error.message);
      return imageFailed(res, 503, "The camera crew is swamped. Try again in a moment.");
    }
    if (error instanceof OpenAI.AuthenticationError) {
      console.error("OpenAI API key is invalid.");
    } else if (error instanceof OpenAI.APIError) {
      console.error(`OpenAI API error ${error.status} (${error.code}):`, error.message);
    } else {
      // Includes a missing OPENAI_API_KEY, which `new OpenAI()` throws.
      console.error("Unexpected portrait error:", error);
    }
    return imageFailed(res, 500, "The camera crew tripped.");
  }
}
