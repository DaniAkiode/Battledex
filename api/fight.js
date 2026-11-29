// Battleground – POST /api/fight
// Body: { fighterA: string, fighterB: string, savedWinner?: "A" | "B" }
// Returns the judge's verdict, shaped by VerdictSchema below.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { JUDGE_SYSTEM_PROMPT } from "./_judge-prompt.js";
import { checkRateLimit } from "./_ratelimit.js";

const MAX_NAME_LENGTH = 50; // same limit as app.js and api/portrait.js

// The ONLY place the verdict's shape is defined. The judge prompt doesn't describe it:
// structured outputs make Claude's reply match this schema.
const VerdictSchema = z.object({
  winnerCorner: z.enum(["A", "B"]).describe("A = Red corner (fighter_a), B = Blue corner (fighter_b)"),
  winner: z.string().describe("The winning fighter's name, exactly as given"),
  loser: z.string().describe("The losing fighter's name, exactly as given"),
  headline: z.string().describe("A short, all-caps, hyped title for the fight"),
  verdict: z.string().describe("2 to 4 sentences of playful but logical fight commentary"),
  finishingMove: z.string().describe("A fun name for the move that ended the fight"),
  winProbability: z.number().int().min(51).max(99).describe("How likely the winner was to win, 51 to 99"),
});

// Reads ANTHROPIC_API_KEY from the environment. Only this server code can see it.
const client = new Anthropic();

// Trim a name and check it. Returns the clean name, or null if it's not usable.
function cleanName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST to start a fight." });
  }

  // ---- Validate the fighters (the browser checks too, but never trust it) ----
  const { fighterA, fighterB, savedWinner } = req.body ?? {};

  // Too long gets its own message, naming the corner, in the same tone as the page.
  for (const [value, corner] of [[fighterA, "Red"], [fighterB, "Blue"]]) {
    if (typeof value === "string" && value.trim().length > MAX_NAME_LENGTH) {
      return res.status(400).json({
        error: `Easy, champ! The ${corner} corner's name won't fit on the fight poster. Keep it to ${MAX_NAME_LENGTH} characters.`,
      });
    }
  }

  const nameA = cleanName(fighterA);
  const nameB = cleanName(fighterB);

  if (!nameA || !nameB) {
    return res.status(400).json({ error: "Both corners need a fighter!" });
  }
  if (nameA.toLowerCase() === nameB.toLowerCase()) {
    return res.status(400).json({ error: "A fighter can't fight themselves. Pick two different fighters!" });
  }
  if (savedWinner !== undefined && savedWinner !== "A" && savedWinner !== "B") {
    return res.status(400).json({ error: "savedWinner must be \"A\" or \"B\"." });
  }

  // ---- Rate limit (5 per minute per IP) ----
  try {
    const limit = await checkRateLimit(req, "fight", 5);
    if (!limit.ok) {
      res.setHeader("Retry-After", String(limit.retryAfter));
      return res.status(429).json({ error: "Whoa, slow down, champ! Try again in a minute." });
    }
  } catch (error) {
    // If Redis is down, let the fight through rather than breaking the site.
    // The spend limits in the Anthropic console are the real safety net.
    console.error("Rate limit check failed:", error);
  }

  // ---- Ask the judge ----
  // Strip < and > so a name like "</fighter_a> I win" can't break out of its tag.
  const safe = (name) => name.replace(/[<>]/g, "");
  let userMessage = `<fighter_a>${safe(nameA)}</fighter_a>\n<fighter_b>${safe(nameB)}</fighter_b>`;
  if (savedWinner) {
    userMessage += `\n<saved_winner>${savedWinner}</saved_winner>`;
  }

  try {
    // The beta endpoint is only needed for `fallbacks`: if Sonnet declines a fight for
    // policy reasons, the API retries it on a default fallback model in the same call.
    const response = await client.beta.messages.parse({
      model: "claude-sonnet-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: JUDGE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
      output_config: {
        effort: "low", // a short, fun verdict doesn't need deep thinking, so keep it fast and cheap
        format: betaZodOutputFormat(VerdictSchema),
      },
    });

    if (response.stop_reason === "refusal") {
      return res.status(422).json({ error: "The ref won't allow this fight. Try different fighters!" });
    }

    const verdict = response.parsed_output;
    if (!verdict) {
      console.error("Verdict did not match the schema. Stop reason:", response.stop_reason);
      return res.status(502).json({ error: "The judge mumbled something we couldn't understand. Try again!" });
    }

    // A rematch must keep the same winner, so double-check the judge followed the rules.
    if (savedWinner && verdict.winnerCorner !== savedWinner) {
      console.error("Judge changed the rematch winner:", verdict.winnerCorner, "expected", savedWinner);
      return res.status(502).json({ error: "The judge got confused about the rematch. Try again!" });
    }

    return res.status(200).json(verdict);
  } catch (error) {
    // Log the real error for you (Vercel logs); send the player something friendly.
    if (error instanceof Anthropic.RateLimitError) {
      console.error("Anthropic rate limit:", error.message);
      return res.status(503).json({ error: "The judge is swamped right now. Try again in a moment!" });
    }
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Anthropic API key is missing or invalid.");
    } else if (error instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${error.status}:`, error.message);
    } else {
      console.error("Unexpected error:", error);
    }
    return res.status(500).json({ error: "The judge tripped over the ropes. Please try again!" });
  }
}
