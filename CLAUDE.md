# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Battleground: type two fighters, an AI judge (Claude) picks a winner with hyped commentary, OpenAI draws a portrait of each fighter, and fighters are collected in a "Battle Dex". It's a public portfolio project built by a learner, so keep code simple, readable and beginner-friendly (vanilla HTML/CSS/JS, no frameworks or bundlers).

- `project-brief.md` is the design spec: data shapes, content rules, rematch logic, cost/abuse protection. Read it before designing any feature.
- `project-build.md` is the staged build plan. Work happens **one stage at a time**; don't build ahead into later stages unless asked. When a stage changes, update its checklist there.

## Running it

- No build, lint or test setup exists yet (no `package.json`).
- Stages 1–3: open `index.html` directly in a browser, or serve the folder statically.
- From Stage 4 (serverless functions): `vercel dev` runs the page and `/api` functions locally. The project is already linked to Vercel (`.vercel/`), and secrets live in `.env.local` / Vercel Environment Variables (`ANTHROPIC_API_KEY`, later an OpenAI key and Upstash Redis).
- When a `package.json` is added, it needs `"type": "module"`: the `api/` files use ES module syntax.

## Architecture

- **Front end:** `index.html` + `style.css` + `app.js`, loaded with `defer`. `index.html` currently holds hard-coded sample verdict and Dex cards so the styling can be seen; `app.js` is meant to replace them using the element ids already in the markup (`fighter-a`/`fighter-b`, `fight-btn`, `form-message`, `verdict-*`, `odds-*`, `dex-grid`, `dex-count`, `dex-empty`, `portrait-a`/`portrait-b`). Theme colours and fonts are CSS variables at the top of `style.css`.
- **Corners:** Fighter A is the Red corner, Fighter B the Blue corner. This naming is shared by the HTML, the judge prompt and the verdict's `winnerCorner` field.
- **Backend:** Vercel serverless functions in `api/`, which keep API keys off the client. Planned: `api/fight.js` (Claude verdict) and `api/portrait.js` (OpenAI image). Files starting with `_` in `api/` are helpers, not routes.
- **Judge prompt:** `api/_judge-prompt.js` exports `JUDGE_SYSTEM_PROMPT`. It always names exactly one winner (no ties or refusals, even mirror matches), keeps the verdict to 2–4 playful but logical sentences, and treats fighter text in `<fighter_a>`/`<fighter_b>` tags as description only (prompt-injection guard). An optional `<saved_winner>` tag forces the same winner on rematches.
- **Verdict shape:** the prompt deliberately does **not** describe the JSON output. The shape is defined only by a zod schema in `api/fight.js` with structured output: `winnerCorner`, `winner`, `loser`, `headline`, `verdict`, `finishingMove`, `winProbability` (51–99). This replaces the older `commentary` + `story[]` fields in the brief's example, so the sample verdict markup (commentary paragraph + story list) will need to change to match.
- **Persistence (planned):** localStorage only. Fighter id = lowercased, trimmed name; matchup key = the two ids sorted alphabetically, so A vs B and B vs A share a saved winner. Portraits are downscaled to ~256px WebP data URLs because OpenAI image URLs expire.
- **Validation:** inputs are max 100 characters, trimmed, not blank. Enforce this on the server too, not just the `maxlength` in the HTML.
