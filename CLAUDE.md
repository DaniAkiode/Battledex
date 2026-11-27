# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Battleground: type two fighters, an AI judge (Claude) picks a winner with hyped commentary, OpenAI draws a portrait of each fighter, and fighters are collected in a "Battle Dex". It's a public portfolio project built by a learner, so keep code simple, readable and beginner-friendly (vanilla HTML/CSS/JS, no frameworks or bundlers).

- `project-brief.md` is the design spec: data shapes, content rules, rematch logic, cost/abuse protection. Read it before designing any feature.
- `project-build.md` is the staged build plan. Work happens **one stage at a time**; don't build ahead into later stages unless asked. When a stage changes, update its checklist there.

## Running it

- `npm install`, then `vercel dev` (serves the page and the `/api` functions locally). Don't add a `dev` script that calls `vercel dev`: Vercel runs the `dev` script itself, so it would call itself. Opening `index.html` directly won't work any more, because FIGHT calls `/api/fight`.
- No build, lint or test setup exists.
- The project is linked to Vercel (`.vercel/`). Secrets go in the git-ignored `.env` (template: `.env.example`) and in Vercel's Environment Variables: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`. Without the Upstash vars, rate limiting is switched off.
- `package.json` has `"type": "module"`; the `api/` files are ES modules.

## Architecture

- **Front end:** `index.html` + `style.css` + `app.js`, loaded with `defer`. `index.html` currently holds hard-coded sample verdict and Dex cards so the styling can be seen; `app.js` is meant to replace them using the element ids already in the markup (`fighter-a`/`fighter-b`, `fight-btn`, `form-message`, `verdict-*`, `odds-*`, `dex-grid`, `dex-count`, `dex-empty`, `portrait-a`/`portrait-b`). Theme colours and fonts are CSS variables at the top of `style.css`.
- **Corners:** Fighter A is the Red corner, Fighter B the Blue corner. This naming is shared by the HTML, the judge prompt and the verdict's `winnerCorner` field.
- **Backend:** Vercel serverless functions in `api/`, which keep API keys off the client. `api/fight.js` validates the names, rate limits, then calls Claude (`claude-sonnet-5-5`, `effort: "low"`, server-side refusal `fallbacks: "default"` via the beta endpoint) and returns the verdict. `api/portrait.js` (OpenAI image) is planned for Stage 5. Files starting with `_` in `api/` are helpers, not routes. `api/_ratelimit.js` (5 requests/min per IP via Upstash) is shared, so the portrait function should use it too.
- **Judge prompt:** `api/_judge-prompt.js` exports `JUDGE_SYSTEM_PROMPT`. It always names exactly one winner (no ties or refusals, even mirror matches), keeps the verdict to 2–4 playful but logical sentences, and treats fighter text in `<fighter_a>`/`<fighter_b>` tags as description only (prompt-injection guard). An optional `<saved_winner>` tag forces the same winner on rematches.
- **Verdict shape:** the prompt deliberately does **not** describe the JSON output. The shape is defined only by `VerdictSchema` (zod) in `api/fight.js`, enforced with native structured outputs (`client.beta.messages.parse` + `betaZodOutputFormat`): `winnerCorner`, `winner`, `loser`, `headline`, `verdict`, `finishingMove`, `winProbability` (51–99). `showVerdict()` in `app.js` renders that shape. It replaces the older `commentary` + `story[]` fields in the brief's example.
- **Portraits:** after the verdict shows, `app.js` calls `api/portrait.js` for both fighters at once (OpenAI `gpt-image-1-mini`, low quality, 1024px WebP, returned as a base64 data URL). Every prompt comes from `buildPortraitPrompt()` in `api/_art-style.js`: the subject first, stated literally, then a stay-true-to-form rule (so dragons, objects and animals aren't turned into humans), then the one shared art style. Never write a style into a prompt anywhere else. Moderation-blocked (`moderation_blocked`, 422, no retry) and generic failures (`image_failed`, retry button) are separate error cases all the way to the UI. A fight counter in `app.js` drops portraits that arrive after a newer fight has started.
- **Rate limits:** separate counters per endpoint in `api/_ratelimit.js`: 5/min for fights, 10/min for portraits (2 per fight).
- **Persistence (planned):** localStorage only. Fighter id = lowercased, trimmed name; matchup key = the two ids sorted alphabetically, so A vs B and B vs A share a saved winner. Portraits are downscaled to ~256px WebP data URLs because OpenAI image URLs expire.
- **Validation:** inputs are max 100 characters, trimmed, not blank. Enforce this on the server too, not just the `maxlength` in the HTML.
