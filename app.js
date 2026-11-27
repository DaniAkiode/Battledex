// Battleground – app logic
// Stage 4: pressing FIGHT asks /api/fight for a real verdict from the AI judge.
// Stage 5: once the verdict is showing, /api/portrait draws both fighters.
// The Battle Dex (Stage 6) comes later.

const MAX_NAME_LENGTH = 100;

const LOADING_MESSAGES = [
  "The crowd is going wild…",
  "The fighters are stepping into the ring…",
  "The judge is cracking their knuckles…",
  "Somebody just threw a chair…",
  "Ding ding ding!",
];

// ---------- Page elements ----------
const inputA = document.getElementById("fighter-a");
const inputB = document.getElementById("fighter-b");
const fightBtn = document.getElementById("fight-btn");
const formMessage = document.getElementById("form-message");

const verdictBox = document.getElementById("verdict");
const headlineEl = document.getElementById("verdict-headline");
const winnerBadge = document.getElementById("verdict-winner-badge");
const winnerEl = document.getElementById("verdict-winner");
const oddsFill = document.getElementById("odds-fill");
const oddsLabel = document.getElementById("odds-label");
const verdictText = document.getElementById("verdict-text");
const moveEl = document.getElementById("verdict-move");

const portraitA = document.getElementById("portrait-a");
const portraitB = document.getElementById("portrait-b");

// Goes up by one every fight. Portraits from an older fight that arrive late are ignored.
let currentFight = 0;

// ---------- Messages under the FIGHT button ----------
function showError(text) {
  formMessage.classList.remove("form-message--loading");
  formMessage.textContent = text;
}

function clearMessage() {
  formMessage.classList.remove("form-message--loading");
  formMessage.textContent = "";
}

// Rotates through LOADING_MESSAGES. Returns a function that stops it.
function startLoading() {
  let i = 0;
  formMessage.classList.add("form-message--loading");
  formMessage.textContent = LOADING_MESSAGES[0];

  const timer = setInterval(() => {
    i = (i + 1) % LOADING_MESSAGES.length;
    formMessage.textContent = LOADING_MESSAGES[i];
  }, 1500);

  return () => {
    clearInterval(timer);
    clearMessage();
  };
}

// ---------- Validation ----------
// Returns an error message, or null if the fighters are good to go.
function validate(nameA, nameB) {
  if (!nameA || !nameB) return "Both corners need a fighter!";
  if (nameA.length > MAX_NAME_LENGTH || nameB.length > MAX_NAME_LENGTH) {
    return `Keep fighter names under ${MAX_NAME_LENGTH} characters.`;
  }
  if (nameA.toLowerCase() === nameB.toLowerCase()) {
    return "A fighter can't fight themselves. Pick two different fighters!";
  }
  return null;
}

// ---------- Show the verdict ----------
// `verdict` has the shape defined by the zod schema in api/fight.js.
function showVerdict(verdict) {
  headlineEl.textContent = verdict.headline;
  winnerEl.textContent = verdict.winner;
  verdictText.textContent = verdict.verdict;
  moveEl.textContent = verdict.finishingMove;
  oddsLabel.textContent = `${verdict.winProbability}% win chance`;

  // Colour the winner badge by corner: A = red, B = blue.
  winnerBadge.classList.toggle("verdict__winner--red", verdict.winnerCorner === "A");
  winnerBadge.classList.toggle("verdict__winner--blue", verdict.winnerCorner === "B");

  // Reset the bar to 0, then fill it on the next frame so it animates.
  oddsFill.style.width = "0";
  verdictBox.hidden = false;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      oddsFill.style.width = `${verdict.winProbability}%`;
    });
  });

  verdictBox.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Ask the judge ----------
async function requestVerdict(fighterA, fighterB) {
  const res = await fetch("/api/fight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fighterA, fighterB }),
  });

  // The server always replies with JSON, but a crashed function might not.
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error ?? "Something went wrong. Please try again!");
  }
  return data;
}

// ---------- Portraits ----------
// Thrown when /api/portrait fails. `code` is "moderation_blocked" or "image_failed".
class PortraitError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function requestPortrait(name) {
  let res;
  try {
    res = await fetch("/api/portrait", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
  } catch {
    throw new PortraitError("image_failed", "Can't reach the camera crew.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.image) {
    const code = data?.error === "moderation_blocked" ? "moderation_blocked" : "image_failed";
    throw new PortraitError(code, data?.message ?? "The camera crew tripped.");
  }
  return data.image;
}

// Small helper to make an element with a class and some text.
function make(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

// Puts a portrait box into one state: "empty", "loading", "image", "blocked" or "failed".
function setPortrait(box, state, options = {}) {
  box.className = `portrait portrait--${state}`;
  box.setAttribute("aria-busy", state === "loading" ? "true" : "false");
  box.replaceChildren();

  if (state === "empty") {
    box.append(make("span", "portrait__placeholder", "?"));
  } else if (state === "loading") {
    box.append(make("span", "portrait__status", "Drawing…"));
  } else if (state === "image") {
    const img = document.createElement("img");
    img.alt = `Portrait of ${options.name}`;
    img.addEventListener("load", () => img.classList.add("is-loaded")); // fades in (see CSS)
    img.src = options.src;
    box.append(img);
  } else if (state === "blocked") {
    // Moderation said no: show the ref's red card. No retry, it would be blocked again.
    box.append(make("span", "portrait__icon", "🟥"), make("span", "portrait__status", "Portrait blocked by the ref"));
  } else if (state === "failed") {
    // Something broke: trying again can work, so offer a Retry button.
    const retry = make("button", "portrait__retry", "Retry");
    retry.type = "button";
    retry.addEventListener("click", options.onRetry);
    box.append(make("span", "portrait__icon", "📷"), make("span", "portrait__status", options.message), retry);
  }
}

async function loadPortrait(box, name, fightId) {
  setPortrait(box, "loading");
  try {
    const src = await requestPortrait(name);
    if (fightId !== currentFight) return; // a newer fight has started
    setPortrait(box, "image", { src, name });
  } catch (error) {
    if (fightId !== currentFight) return;
    if (error.code === "moderation_blocked") {
      setPortrait(box, "blocked");
    } else {
      setPortrait(box, "failed", {
        message: error.message,
        onRetry: () => loadPortrait(box, name, fightId),
      });
    }
  }
}

// Both at the same time. allSettled means one failing never cancels the other.
function loadPortraits(nameA, nameB, fightId) {
  return Promise.allSettled([
    loadPortrait(portraitA, nameA, fightId),
    loadPortrait(portraitB, nameB, fightId),
  ]);
}

// ---------- FIGHT! ----------
async function startFight() {
  const nameA = inputA.value.trim();
  const nameB = inputB.value.trim();

  const problem = validate(nameA, nameB);
  if (problem) {
    showError(problem);
    return;
  }

  const fightId = ++currentFight;
  setPortrait(portraitA, "empty");
  setPortrait(portraitB, "empty");

  fightBtn.disabled = true;
  const stopLoading = startLoading();

  try {
    const verdict = await requestVerdict(nameA, nameB);
    stopLoading();
    showVerdict(verdict);
    // Verdict first, portraits after. Not awaited: the FIGHT button comes back straight away.
    loadPortraits(nameA, nameB, fightId);
  } catch (error) {
    stopLoading();
    // fetch() itself throws a TypeError when the network is down.
    showError(error instanceof TypeError ? "Can't reach the arena. Check your connection!" : error.message);
  } finally {
    fightBtn.disabled = false;
  }
}

fightBtn.addEventListener("click", startFight);

// Pressing Enter in either box starts the fight too.
for (const input of [inputA, inputB]) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !fightBtn.disabled) startFight();
  });
}
