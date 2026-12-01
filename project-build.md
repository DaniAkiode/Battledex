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
- [ ] 7. Image compression
- [ ] 8. Launch

---

## 1. Get set up

**Goal:** every tool and account you'll need, ready before you write any code.

1. **Install Node.js** (the LTS version) from nodejs.org. Check it worked: `node -v` and `npm -v` both print a version.
2. **Install the Vercel CLI:** `npm install -g vercel`, then `vercel login`.
3. **Create accounts:** GitHub, Vercel (sign in with GitHub), Anthropic Console, OpenAI Platform.
4. **Set spend limits** (e.g. $5–10/month):
   - Anthropic Console → Settings → Limits
   - OpenAI Platform → Settings → Limits

   This is your real safety net if something goes wrong later.
5. **Create API keys** in both consoles. Keep them somewhere safe for now; you won't use them until Stages 4 and 5. Never paste them into front-end code.
6. **Make a GitHub repo**, clone it, and add a `.gitignore` with `.env*`, `node_modules/` and `.vercel/`.

✅ **Done when:** everything's installed and both spend limits are on.

---

## 2. Build the page

**Goal:** a static page that looks like a fight game. Nothing works yet, and that's fine.

**Files:** `index.html`, `style.css`, an empty `app.js`

1. **HTML structure:**
   - Header with the title and a tagline
   - The arena: a **Red corner** (Fighter A) and **Blue corner** (Fighter B), each with a portrait box and a text input (`maxlength="50"`), with a big "VS" between them
   - A **FIGHT!** button and a message line for errors
   - A verdict area with headline, winner, win-chance bar, commentary and finishing move
   - A Battle Dex section with a grid of fighter cards (portrait, name, wins/losses) and an "empty Dex" message
2. **Fill it with sample content** (a fake verdict, 3–4 fake Dex cards) so you can see the styling. Give each part an `id` so JavaScript can fill it in later.
3. **CSS:**
   - Put colours and fonts in CSS variables at the top (`--red`, `--blue`, `--gold`…), so the whole look can change in one place
   - Dark arena background, a bold display font (e.g. Bungee), red vs blue corners
4. **Check on mobile:** open browser dev tools → device toolbar → try ~375px wide. The corners should stack and nothing should scroll sideways.
5. **Deploy straight away:** run `vercel` in the project folder. Getting a live URL early means later deploys are boring.

✅ **Done when:** it looks good, even though nothing works yet.

---

## 3. Make a fake fight work

**Goal:** the whole fight flow works in the browser with a made-up verdict, so it costs nothing yet.

**Files:** `app.js`, `index.html`

1. **Read the inputs** when FIGHT is clicked, and trim spaces from both names.
2. **Validate:**
   - Block blank names
   - Block identical names, compared lowercased and trimmed so "Batman" and " batman " count as the same
   - Show the problem in the message line instead of using `alert()`
3. **Make a fake verdict** with the same shape the real AI will return in Stage 4:
   `winnerCorner`, `winner`, `loser`, `headline`, `verdict`, `finishingMove`, `winProbability`
   - Pick the winner at random and make `winProbability` a random number from 51 to 99
   - Write a few template sentences that slot the names in
4. **Follow the judge rules** from the start, so the fake judge matches the real one:
   - The judge **always names one winner**: no ties and no refusals, even for identical matchups
   - The verdict is **2–4 sentences max**: fun and playful, but the reasoning still makes sense
5. **Show the verdict:** write a `showVerdict(verdict)` function that fills in the verdict area. Stage 4 reuses it unchanged, which is why the fake verdict's shape matters.
6. **Update the sample markup:** replace the old commentary paragraph and round-by-round story list with one `verdict` paragraph, and hide the verdict area until the first fight.
7. **Put it live:** `vercel --prod`, then test on your phone.

✅ **Done when:** the fake fight works on your live website.

---

## 4. Real AI verdict

**Goal:** swap the fake verdict for a real one from Claude, without exposing your API key.

**Files:** `package.json`, `api/fight.js`, `api/_judge-prompt.js` (already written), `app.js`

1. **Set up packages:** `npm init -y`, add `"type": "module"` to `package.json`, then `npm install @anthropic-ai/sdk zod`.
2. **Add your key:**
   - Put `ANTHROPIC_API_KEY=...` in `.env.local` for local testing
   - Add the same variable in Vercel → Project → Settings → Environment Variables for the live site
3. **Create your first serverless function, `api/fight.js`:**
   - Only accept `POST` requests
   - Validate on the server too: both names present, trimmed, max 50 characters, not identical. Send back a `400` error if they fail.
   - Build the user message with the names in tags: `<fighter_a>…</fighter_a>` and `<fighter_b>…</fighter_b>`
   - Call Claude with a fast, cheap model, using the judge prompt in `api/_judge-prompt.js` as the system prompt
4. **Define the verdict shape with a zod schema** (`winnerCorner`, `winner`, `loser`, `headline`, `verdict`, `finishingMove`, `winProbability`), and ask Claude for structured output that matches it.
   - The prompt doesn't describe the JSON, so the schema is the only place it's defined
   - Put the 51–99 limit for `winProbability` in the schema
5. **Return the verdict** as JSON. If anything throws, return a `500` with a friendly message. Never send back the raw error or your key.
6. **Call it from the browser:** in `app.js`, replace the fake verdict with `fetch("/api/fight", …)` and pass the result to `showVerdict()`.
7. **Loading and errors:**
   - Disable the FIGHT button while waiting
   - Rotate loading messages like *"The crowd is going wild…"*
   - If the call fails, show a friendly error and turn the button back on
8. **Test locally with `vercel dev`** before deploying. Try normal fights, silly ones, and gaming attempts like "a god who always wins". The judge should laugh those off.

✅ **Done when:** real fights work on the live site.

---

## 5. Fighter portraits

**Goal:** an AI portrait for each fighter, which never slows down or breaks the verdict.

**Files:** `api/portrait.js`, `app.js`, `style.css`

1. **Install and set up OpenAI:** `npm install openai`, then add `OPENAI_API_KEY` to `.env.local` and to Vercel.
2. **Create `api/portrait.js`:**
   - Takes one fighter name and returns one image
   - Use the smallest size and lowest quality that still look good, since images are the main cost
   - Validate the name on the server again (max 50 characters)
   - Use the shared rate limiter in `api/_ratelimit.js`, with its own counter (10 a minute, since every fight needs 2 portraits)
3. **Shared art style template:** every image the app creates must use this exact style, so the Dex looks like a matching set.
   - Save it once in `api/_art-style.js` (like `api/_judge-prompt.js`), and build every image prompt as *fighter name + template*. Never write the style out again anywhere else.
   - The template:

     > Sleek, high-tech futuristic style blending cyberpunk and sci-fi. Ultra-detailed, photorealistic 3D render, premium digital concept art, cinematic composition, 8K quality. Colour palette of electric blue, neon purple, deep black and subtle chrome accents. Cinematic lighting with glowing neon rim light, reflective surfaces, intricate details and a dramatic low-angle perspective. Show the subject in a dynamic action pose, centered and filling most of the frame. Behind it, a dark atmospheric futuristic cityscape with towering megastructures, glowing neon lights, holographic glows and futuristic transport, softly blurred in atmospheric fog so the subject stands out clearly. Absolutely no text, words, letters, numbers, logos, watermarks, UI elements, borders, or frames of any kind. The image only, nothing else on the canvas.

   - The fighter is always the focus; the futuristic city is only a soft, blurred background.
4. **Order of events in `app.js`:**
   - Show the verdict first
   - Then request both portraits **at the same time** (`Promise.allSettled`), so one failing doesn't cancel the other
   - Fade each portrait in when it arrives
5. **Two separate image errors.** A blocked image and a broken image are different problems, so keep them as different cases from server to screen:
   - **Moderation-blocked:** OpenAI's safety system refused the prompt, which happens especially with unflattering pictures of real people. `api/portrait.js` spots OpenAI's moderation/content-policy error and returns its own clear code (e.g. `{ error: "moderation_blocked" }` with status `422`). The page shows a styled placeholder (*"Portrait blocked by the ref 🟥"*). Don't offer a retry: the same prompt will be blocked again.
   - **Generic failure:** anything else, such as a timeout, network problem, rate limit or OpenAI outage. Return a different code (e.g. `{ error: "image_failed" }` with status `500`/`503`), and show a separate placeholder (*"The camera crew tripped 📷"*) with a **Retry** button, because trying again can work.
   - Neither error ever breaks the fight: the verdict stays on screen either way.
6. **Show a loading state** in each portrait box (a pulse or spinner) while you wait.

✅ **Done when:** both portraits show up after a fight.

---

## 6. Battle Dex

**Goal:** fighters are saved, listed, reusable and deletable, all inside the browser.

**Files:** `app.js`, `index.html`, `style.css`

**Storage basics**

1. **One place for storage:** write small helpers, `loadFighters()` and `saveFighters(fighters)`, and use them everywhere. Nothing else touches localStorage directly.
2. **Be safe:** wrap every read and write in `try/catch`. A failed read gives an empty Dex. A failed save shows a "Dex is full" message instead of crashing.

**Save**

3. **Fighter shape:** `{ id, name, portrait, wins, losses, createdAt }`
   - `id` = the name lowercased and trimmed, so "Batman" and " batman " are the same fighter
4. **Shrink portraits first:** OpenAI images are big and don't last, so draw each one onto a `<canvas>` at about 256px and save `canvas.toDataURL("image/webp", 0.8)` (~20–40KB).
5. **The player chooses who to save:** after a fight, show one button per fighter under the verdict (**+ Save Batman**, **+ Save Goku**). Each saves only that fighter, then changes to **✓ Batman saved**.
   - Fighters already in the Dex get +1 win or +1 loss straight away
   - A new fighter is added (with this fight's result) only when their Save button is pressed, never as a duplicate

**Dex view**

6. **Its own view:** the Dex gets its own screen, separate from the arena. Use two sections and show one at a time by toggling `hidden`. No router or extra pages needed.
7. **Open it** with a "Battle Dex" button in the header.
8. **Two buttons at the top of the Dex view:**
   - **Back to last fight:** returns to the arena showing your most recent fight (both fighters, portraits and verdict). Save that fight in localStorage too, so it survives a refresh. Hide the button until you've had a fight.
   - **New fight:** returns to the arena with both corners and the verdict cleared, ready to type.

**List**

9. **Draw the Dex** from saved data, newest first: replace the sample cards, update the fighter count, and show the "empty Dex" message when there are none.
10. **Mini trading cards:** each fighter is a styled card with the portrait on top and the name below. Give it a border, rounded corners and the theme colours, so the grid looks like a set of collectible cards.
11. **No detail view:** a card only holds a picture and a name, so clicking it doesn't open anything.
12. **Redraw after every change** (save, fight, delete), so the screen always matches what's stored.

**Pick**

13. **Two small buttons on each card, "Red" and "Blue"**, put that fighter into the corner the player chose and switch back to the arena. Only that corner changes, so either fighter can be swapped out. The fighter keeps their saved portrait, so no new image is needed.
    - The Quick pick chips in the arena use a **"Send to: Red | Blue"** switch. It moves to the other corner after a pick if that one is empty, and follows whichever name box was clicked last.
    - Picking while a finished fight is on screen clears that result but keeps the other fighter. The same fighter can't be in both corners, and picking is blocked while the judge is deciding.
    - A **"✕ Clear arena"** button under FIGHT empties both corners. It shows whenever a corner has a name, and is disabled while judging.

**Delete**

14. **Add a small ✕ button** to each card, with an `aria-label` like "Delete Batman".
15. **Confirm first** in a styled pop-up (a `<dialog>`, not the browser's plain `confirm()`): the fighter's portrait, "Delete Batman?", and **Keep** / **Delete** buttons. You can't undo this.
16. **Remove everything about them:** the fighter and any saved matchups that include their `id`. If they were in your last fight, clear that too. Then redraw the Dex.
17. **Clear all:** a **Clear all** button in the Dex view (hidden when the Dex is empty) uses the same pop-up, then removes every fighter, matchup and the last fight.

**Rematches (same matchup, same winner)**

18. **Matchup key:** the two ids **sorted alphabetically**, so "A vs B" and "B vs A" are the same fight.
19. **First fight:** once both fighters are saved, save the winner under that key.
20. **Rematch:** send the saved winner to `api/fight.js`, which adds a `<saved_winner>` tag. The judge keeps the same winner but tells a new story.

✅ **Done when:** saved fighters are still there after a refresh, show as mini trading cards, can be picked for a new fight, "Back to last fight" and "New fight" both work, and deleted or cleared fighters stay gone.

---

## 7. Image compression

**Goal:** portraits are small enough that the Dex holds well over 10 fighters (aim for 50+) without filling localStorage.

**Files:** `app.js`, `index.html`, `style.css`

**Why it matters:** localStorage only gets about **5MB** per site, and images saved as text (data URLs) take about a third more space than the image itself. One uncompressed portrait can be over 1MB, so without compression the Dex is full after just a few fighters.

**Measure first**

1. **Log the sizes:** after each save, `console.log` each portrait's size (`portrait.length / 1024` ≈ KB) and the whole Dex's size. You can't improve what you don't measure.
2. **Set a budget:** each portrait **≤ 25KB**, and the whole Dex under **~4MB**, which leaves room for records and matchups.

**Compress to the budget**

3. **Shrink to card size:** cards are about 160px wide, so 256px is plenty (it stays sharp on phones with high-resolution screens). Never save the full 1024px image.
4. **Step the quality down:** start with `canvas.toDataURL("image/webp", 0.8)`. If it's over budget, try 0.7, then 0.6. If it's still too big, draw at 192px and try again.
5. **Fallback format:** if the browser can't make WebP (the result doesn't start with `data:image/webp`), use `"image/jpeg"` instead. Never save a PNG: it's far bigger.
6. **Square crop:** draw the centre square of the image, so nothing gets stretched and no space is wasted.

**Store it smartly**

7. **Portraits in their own keys:** save each portrait under its own key (e.g. `battleground:portrait:batman`), separate from the fighters list. Records stay small and quick to save, and one big image failing to save can't wipe out your wins and losses.
8. **Clean up:** deleting a fighter, or pressing Clear all, removes their portrait keys too. Leftover images would quietly eat the space.

**When it's nearly full**

9. **Storage meter:** show "Dex storage: 1.2MB of ~5MB" in the Dex view, so the player can see how full it is.
10. **Full Dex:** if a save fails (`QuotaExceededError`), keep the fighter's record but skip the portrait, and show *"Your Dex is full! Delete a few fighters to make room."* Never crash, and never lose saved fighters.

**Test it**

11. **Fill it up:** save 15+ fighters, refresh, and check they're all still there. The meter should match the logged sizes.
12. **Force the limit:** in the browser console, fill localStorage with junk until it's full, then try to save a fighter. You should see the "Dex is full" message, not an error.

✅ **Done when:** the logs show every portrait under 25KB, 15+ fighters survive a refresh, and a full Dex shows a friendly message instead of breaking.

---

## 8. Launch

**Goal:** safe to share publicly, and polished enough to show off.

**Files:** `api/fight.js`, `api/portrait.js`, `README.md`, `style.css`

1. **Rate limiting (5 requests per minute per IP):** the code is already in `api/_ratelimit.js` and used by `/api/fight` (built early in Stage 4)
   - Add Upstash Redis from the Vercel Marketplace (free tier), and put its REST URL and token in `.env` and Vercel. Until then, rate limiting is switched off.
   - Already applied to **both** `/api/fight` (5 a minute) and `/api/portrait` (10 a minute), each with its own counter
   - Return a `429` response and show "Whoa, slow down, champ!" in the page
   - Serverless functions don't share memory, which is why the counter has to live in Redis
2. **Double-check costs:** the spend limits are still on, and the portrait size and quality are as low as looks good.
3. **Polish:**
   - Animations: the VS slam, the verdict reveal, a win-chance bar that fills up
   - A full mobile check on a real phone
   - Visible keyboard focus and sensible tab order
4. **README with screenshots:** what it is, the live link, screenshots, the tech stack, and how it works (serverless functions keep keys secret, localStorage holds the Dex).
5. **Final deploy:** `vercel --prod`, then run a few fights on the live site from a fresh browser.

✅ **Done when:** you'd happily show it to an employer.
