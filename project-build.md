# Battleground – Build Stages

Do **one stage at a time**. Finish it, check it works, commit, tick it off. Then move on.

Stuck or want more detail? Ask Claude: *"Help me with Stage N."*

## Progress

- [ ] 1. Get set up
- [ ] 2. Build the page
- [ ] 3. Make a fake fight work
- [ ] 4. Real AI verdict
- [ ] 5. Fighter portraits
- [ ] 6. Battle Dex
- [ ] 7. Launch

---

## 1. Get set up

- Install Node.js and the Vercel CLI
- Create accounts: GitHub, Vercel, Anthropic, OpenAI
- Set a **spend limit** on Anthropic and OpenAI (e.g. $5–10)
- Make a GitHub repo for the project

✅ **Done when:** everything's installed and both spend limits are on.

---

## 2. Build the page

- HTML: title, two fighter inputs, FIGHT button, verdict area, Battle Dex section
- CSS: make it look like a fight game, and check it on mobile

✅ **Done when:** it looks good, even though nothing works yet.

---

## 3. Make a fake fight work

- Pressing FIGHT shows a made-up verdict (no AI yet, so it's free)
- The judge **always names one winner**: no ties and no refusals, even for identical matchups
- The verdict is **2–4 sentences max**: fun and playful, but the reasoning still makes sense
- Block blank or identical names
- Put it live on Vercel

✅ **Done when:** the fake fight works on your live website.

---

## 4. Real AI verdict

- Create your first serverless function: `api/fight.js`
- It calls Claude, which returns a hyped commentary and a short fight story
- Use the judge prompt in `api/_judge-prompt.js` as the system prompt
- Define the verdict's shape with a **zod schema** (`winnerCorner`, `winner`, `loser`, `headline`, `verdict`, `finishingMove`, `winProbability`) and ask Claude for structured output that matches it. The prompt doesn't describe the JSON, so the schema is the only place it's defined
- Show a loading message while waiting, and a friendly error if it fails

✅ **Done when:** real fights work on the live site.

---

## 5. Fighter portraits

- Create `api/portrait.js`, which asks OpenAI for one portrait per fighter
- Show the verdict first, and portraits when they're ready
- If an image is refused, show a placeholder instead

✅ **Done when:** both portraits show up after a fight.

---

## 6. Battle Dex

- Save fighters (name, portrait, wins/losses) in localStorage
- Click a saved fighter to use them again (no new portrait needed)
- The same matchup always has the same winner, with a new story each time

✅ **Done when:** your fighters are still there after refreshing the page.

---

## 7. Launch

- Add rate limiting (5 requests per minute)
- Polish: animations, a mobile check, a README with screenshots

✅ **Done when:** you'd happily show it to an employer.
