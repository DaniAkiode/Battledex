// Battleground – app logic
// Stage 4: pressing FIGHT asks /api/fight for a real verdict from the AI judge.
// Portraits (Stage 5) and the Battle Dex (Stage 6) come later.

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

// ---------- FIGHT! ----------
async function startFight() {
  const nameA = inputA.value.trim();
  const nameB = inputB.value.trim();

  const problem = validate(nameA, nameB);
  if (problem) {
    showError(problem);
    return;
  }

  fightBtn.disabled = true;
  const stopLoading = startLoading();

  try {
    const verdict = await requestVerdict(nameA, nameB);
    stopLoading();
    showVerdict(verdict);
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
