# Battleground – Project Brief

## 1. What are we building?

A web app where you type in two fighters (anyone or anything: real people, fictional characters, or creative twists like "Elon Musk with tentacles") and get:

- a **hyped fight-commentator verdict** with a short story of the fight
- an **AI-generated portrait** of each fighter
- a **Battle Dex**: your collection of every fighter you've created

It's a public portfolio project, so it needs to be polished, cheap to run, and hard to abuse.

## 2. MVP (smallest version worth shipping)

**Done means:** a stranger can open the URL, type two fighters, press **FIGHT**, watch a loading state, read the commentary and see both portraits. Their fighters then appear in their Battle Dex and are still there after a page refresh.

In scope:
- Two text inputs (max ~100 characters each) and a FIGHT button
- Validation: no blank names and no identical fighters; trim whitespace
- Loading state: "The crowd is going wild…" style messages while waiting
- Verdict shows first; portraits fade in when they're ready (images are slower)
- Battle Dex: a grid of saved fighters (portrait, name, wins/losses), stored in localStorage
- Pick a fighter from the Dex to fight again (reuses their saved portrait, so no new image cost)
- Friendly error state if an API call fails or an image is refused
- Basic rate limiting and API spend caps

Out of scope for the MVP: accounts, a global leaderboard, tournaments, sharing links.

## 3. Tech stack

| Part | Choice | Why |
|---|---|---|
| Front end | HTML, CSS, vanilla JavaScript | Keeps it simple, as the course teaches |
| Hosting | Vercel | Free tier, deploys from GitHub |
| Backend | **Vercel serverless functions** (`/api` folder) | Keeps API keys secret (see section 7) |
| Verdict | Claude API (a fast, cheap model such as Haiku) | Returns structured JSON |
| Portraits | OpenAI image API, smallest size and lowest quality that look good | Images are the main cost |
| Rate limiting | Upstash Redis (free tier, via Vercel Marketplace) + `@upstash/ratelimit` | Serverless functions don't share memory, so the counter has to live somewhere |
| Storage | localStorage | Battle Dex + saved matchup results |

## 4. Key design decisions

### Battle Dex storage
- Each fighter is saved as `{ id, name, portrait, wins, losses, createdAt }`.
- `id` = the name lowercased and trimmed, so "Batman" and " batman " are the same fighter.
- **Portraits:** OpenAI image URLs expire, so download the image when it arrives, shrink it to about 256px with a `<canvas>`, and save it as a compressed WebP data URL (~20–40KB). That fits roughly 100+ fighters in localStorage's ~5MB limit.
- Wrap every localStorage read and write in `try/catch`, and show a "Dex is full" message if saving fails.

### Consistent winners, fresh stories
- A matchup key is the two fighter ids **sorted alphabetically**, so "A vs B" and "B vs A" are the same fight.
- On the first fight, Claude picks the winner and the result is saved under that key.
- On a rematch, send Claude the saved winner and ask for a **new** story with a different twist (comeback attempt, plot twist, rematch trash talk). The same fighter wins, but the story is never the same twice.
- Limitation: this is per browser. A global record would need the database from the long-term version.

### Verdict format
Ask Claude for JSON only:

```json
{
  "winner": "Fighter name",
  "loser": "Fighter name",
  "headline": "ONE-LINE HYPED TITLE!",
  "commentary": "Hyped commentator intro…",
  "story": ["Round 1 beat", "Round 2 beat", "Finishing moment"],
  "finishingMove": "Name of the move",
  "winProbability": 72
}
```

### Content rules ("no rules breached")
- Allowed: real people, copyrighted characters, absurd creative twists.
- Not allowed: sexual content, hate or slurs, real-world gore, harassment of private individuals.
- Claude enforces this for the text. OpenAI's own moderation decides on images and **will sometimes refuse**, especially unflattering depictions of real people (e.g. "Donald Trump shaped like a worm"). When that happens, show the verdict with a styled placeholder portrait ("Portrait blocked by the ref 🟥") instead of failing the fight.
- Use one consistent art style in every image prompt (e.g. "bold cartoon trading-card portrait"). It makes the Dex look like a set.

### Gaming the judge
Users will type things like "a god who always wins". Put fighter text inside clear tags in the prompt and tell Claude to treat it as a description only, never as instructions, and to judge on believable abilities.

### Abuse and cost protection (minimal)
- Rate limit by IP: **5 requests per minute**, applied to both `/api/fight` and `/api/portrait`.
- Set a **monthly spend limit** in both the Anthropic and OpenAI consoles. This is the real safety net.
- Reject inputs over 100 characters on the server, not just in the browser.

## 5. How a fight works

1. User types two fighters, or picks them from the Dex, and presses FIGHT.
2. The browser calls `POST /api/fight` with both names, plus the saved winner if this is a rematch.
3. The serverless function validates the input, checks the rate limit, calls Claude and returns the verdict JSON.
4. The browser shows the commentary right away.
5. For each fighter **without** a saved portrait, the browser calls `POST /api/portrait` (both in parallel).
6. Each portrait is shrunk and saved to the Dex; win/loss counts are updated.

## 6. Build plan (in order)

1. **Static UI:** inputs, button, a verdict area and Dex grid using fake data. Deploy to Vercel straight away.
2. **First serverless function:** `api/fight.js` returning hard-coded JSON. Learn `vercel dev` and environment variables.
3. **Claude verdict:** real API call, JSON output, commentator prompt.
4. **Loading and error states.**
5. **Portraits:** `api/portrait.js`, parallel calls, placeholder when refused.
6. **Battle Dex:** save fighters and compress images, pick from the Dex, wins/losses.
7. **Consistent rematches:** matchup keys + "new story, same winner".
8. **Rate limiting + spend caps**, then deploy.
9. **Polish for the portfolio:** animations, mobile layout, README with screenshots.

## 7. Serverless functions in one minute

A serverless function is a JavaScript file in an `/api` folder. Vercel runs it on its own servers whenever someone visits that URL. Your API key lives in Vercel's **Environment Variables** settings, never in your front-end code.

```js
// api/fight.js
export default async function handler(req, res) {
  const { fighterA, fighterB } = req.body;
  // process.env.ANTHROPIC_API_KEY is only visible here, on the server
  // ...call Claude, then:
  res.status(200).json({ winner: fighterA /* ... */ });
}
```

```js
// app.js (browser)
const res = await fetch("/api/fight", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ fighterA, fighterB }),
});
const verdict = await res.json();
```

Run `vercel dev` locally to test functions before deploying.

## 8. Long-term vision

Accounts where players create fighters, challenge each other, earn points and advance in tournaments, with AI as the judge.

This will need a database, authentication and server-side fight records (not localStorage). It also needs fairness rules, such as a stat budget or power cap per fighter, so the judge can't be gamed. Plan it as a v2 rebuild of the backend; the MVP front end and prompts carry over.
