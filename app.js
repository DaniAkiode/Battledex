// Battleground – app logic
// Stage 4: pressing FIGHT asks /api/fight for a real verdict from the AI judge.
// Stage 5: once the verdict is showing, /api/portrait draws both fighters.
// Stage 6: the player can save fighters to the Battle Dex (localStorage), with records and rematches.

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

const arenaView = document.getElementById("arena-view");
const dexView = document.getElementById("dex-view");
const dexOpenBtn = document.getElementById("dex-open-btn");
const dexTitle = document.getElementById("dex-title");
const dexGrid = document.getElementById("dex-grid");
const dexCount = document.getElementById("dex-count");
const dexEmpty = document.getElementById("dex-empty");
const lastFightBtn = document.getElementById("last-fight-btn");
const newFightBtn = document.getElementById("new-fight-btn");
const clearDexBtn = document.getElementById("clear-dex-btn");

const saveRow = document.getElementById("save-row");
const saveABtn = document.getElementById("save-a-btn");
const saveBBtn = document.getElementById("save-b-btn");

const confirmDialog = document.getElementById("confirm-dialog");
const confirmImg = document.getElementById("confirm-img");
const confirmIcon = document.getElementById("confirm-icon");
const confirmTitle = document.getElementById("confirm-title");
const confirmText = document.getElementById("confirm-text");
const confirmOk = document.getElementById("confirm-ok");

// Goes up by one every fight (and on "New fight"). Portraits from an older fight
// that arrive late are still saved to the Dex, but not shown in the arena.
let currentFight = 0;

// True while the arena is showing the most recent fight, so "Back to last fight"
// can just switch views instead of rebuilding it.
let arenaShowsLastFight = false;

// The fight whose verdict is on screen ({ nameA, nameB, verdict }), or null.
// The two Save buttons under the verdict save its fighters, one at a time.
let shownFight = null;

// Shrunk portraits drawn this visit, by fighter id. Used when a fighter is saved
// after their portrait arrived, and so unsaved fighters don't get drawn twice.
const drawnPortraits = new Map();

// ---------- Storage ----------
// The ONLY code that touches localStorage. Every read and write is wrapped in try/catch:
// a broken read gives an empty result, a failed write shows "Dex is full".
const STORAGE_KEYS = {
  fighters: "battleground:fighters",   // [{ id, name, portrait, wins, losses, createdAt }]
  matchups: "battleground:matchups",   // { "batman|goku": { ids: ["batman", "goku"], winner: "goku" } }
  lastFight: "battleground:lastFight", // { nameA, nameB, verdict }
};

function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
    return true;
  } catch {
    showError("Your Battle Dex is full! Delete a few fighters to make room.");
    return false;
  }
}

function loadFighters() {
  const fighters = readStore(STORAGE_KEYS.fighters, []);
  return Array.isArray(fighters) ? fighters : [];
}
const saveFighters = (fighters) => writeStore(STORAGE_KEYS.fighters, fighters);

const loadMatchups = () => readStore(STORAGE_KEYS.matchups, {}) ?? {};
const saveMatchups = (matchups) => writeStore(STORAGE_KEYS.matchups, matchups);

const loadLastFight = () => readStore(STORAGE_KEYS.lastFight, null);
const saveLastFight = (fight) => writeStore(STORAGE_KEYS.lastFight, fight);

// ---------- Fighters ----------
// "Batman" and " batman " are the same fighter.
const toId = (name) => name.trim().toLowerCase();

const findFighter = (name) => loadFighters().find((f) => f.id === toId(name));

// "A vs B" and "B vs A" are the same matchup, so sort the ids.
const matchupKey = (idA, idB) => [idA, idB].sort().join("|");

// If these two have fought before, returns the corner ("A" or "B") of the saved winner.
function savedWinnerFor(nameA, nameB) {
  const saved = loadMatchups()[matchupKey(toId(nameA), toId(nameB))];
  if (!saved) return undefined;
  if (saved.winner === toId(nameA)) return "A";
  if (saved.winner === toId(nameB)) return "B";
  return undefined;
}

// Adds a fight's win and loss to the fighters' records.
// addNew = false: only fighters already in the Dex (used when the fight ends).
// addNew = true:  only `onlyName`, if they're NOT in the Dex yet (used by a Save button).
// Together, every fighter's result is counted exactly once.
function applyResult(fighters, { nameA, nameB, verdict }, addNew, onlyName) {
  for (const [name, corner] of [[nameA, "A"], [nameB, "B"]]) {
    if (onlyName && toId(name) !== toId(onlyName)) continue;
    let fighter = fighters.find((f) => f.id === toId(name));
    if (fighter && addNew) continue; // already counted when the fight ended
    if (!fighter) {
      if (!addNew) continue; // not in the Dex, and not saved (yet)
      fighter = {
        id: toId(name),
        name,
        portrait: drawnPortraits.get(toId(name)) ?? null,
        wins: 0,
        losses: 0,
        createdAt: Date.now(),
      };
      fighters.push(fighter);
    }
    if (verdict.winnerCorner === corner) fighter.wins += 1;
    else fighter.losses += 1;
  }
}

// Remembers who won, so rematches keep the same winner. Only once both fighters are saved,
// and only the FIRST result.
function saveMatchup({ nameA, nameB, verdict }, fighters) {
  const idA = toId(nameA);
  const idB = toId(nameB);
  if (!fighters.some((f) => f.id === idA) || !fighters.some((f) => f.id === idB)) return;

  const matchups = loadMatchups();
  const key = matchupKey(idA, idB);
  if (!matchups[key]) {
    matchups[key] = { ids: [idA, idB], winner: verdict.winnerCorner === "A" ? idA : idB };
    saveMatchups(matchups);
  }
}

// When a fight ends: update fighters already in the Dex, and remember the fight.
// New fighters are NOT saved here. The player chooses with each fighter's Save button.
function recordFight(fight) {
  const fighters = loadFighters();
  applyResult(fighters, fight, false);
  saveFighters(fighters);
  saveMatchup(fight, fighters);
  saveLastFight(fight);
  renderDex();
}

// A Save button under the verdict: adds ONE fighter from that fight to the Dex.
function saveShownFighter(corner) {
  if (!shownFight) return;
  const name = corner === "A" ? shownFight.nameA : shownFight.nameB;
  const fighters = loadFighters();
  applyResult(fighters, shownFight, true, name);
  if (saveFighters(fighters)) {
    saveMatchup(shownFight, fighters); // only does something once both are saved
  }
  renderDex();

  // The pressed button is now disabled, so move focus to the next useful button.
  const other = corner === "A" ? saveBBtn : saveABtn;
  (other.disabled ? fightBtn : other).focus();
}

// One button per fighter: "+ Save Batman", or "✓ Batman saved" once they're in the Dex.
function updateSaveRow() {
  if (!shownFight) {
    saveRow.hidden = true;
    return;
  }
  saveRow.hidden = false;
  for (const [button, name] of [[saveABtn, shownFight.nameA], [saveBBtn, shownFight.nameB]]) {
    const saved = Boolean(findFighter(name));
    button.disabled = saved;
    button.textContent = saved ? `✓ ${name} saved` : `+ Save ${name}`;
    button.title = button.textContent; // shows the full name if it's cut off
  }
}

// Shrinks a portrait to about 256px, because full-size images would fill localStorage fast.
function shrinkImage(src, size = 256) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener("load", () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.getContext("2d").drawImage(img, 0, 0, size, size);
      let small = canvas.toDataURL("image/webp", 0.8);
      // Some browsers (older Safari) can't make WebP and give a big PNG instead. Use JPEG then.
      if (!small.startsWith("data:image/webp")) small = canvas.toDataURL("image/jpeg", 0.8);
      resolve(small);
    });
    img.addEventListener("error", () => reject(new Error("Couldn't read the portrait.")));
    img.src = src;
  });
}

async function savePortrait(name, src) {
  try {
    const small = await shrinkImage(src);
    drawnPortraits.set(toId(name), small); // kept in case they're saved later
    const fighters = loadFighters();
    const fighter = fighters.find((f) => f.id === toId(name));
    if (!fighter) return; // not saved (yet), so nothing to update
    fighter.portrait = small;
    saveFighters(fighters);
    renderDex();
  } catch (error) {
    console.error("Couldn't save portrait:", error);
  }
}

// Opens the confirm pop-up. Resolves true if the player pressed the red button.
function askConfirm({ title, text, okLabel, image }) {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  confirmOk.textContent = okLabel;
  confirmImg.hidden = !image;
  confirmIcon.hidden = Boolean(image);
  if (image) confirmImg.src = image;

  confirmDialog.returnValue = "";
  confirmDialog.showModal();

  return new Promise((resolve) => {
    confirmDialog.addEventListener(
      "close",
      () => resolve(confirmDialog.returnValue === "confirm"),
      { once: true },
    );
  });
}

// Clicking the dark area around the pop-up cancels it.
confirmDialog.addEventListener("click", (event) => {
  if (event.target === confirmDialog) confirmDialog.close("cancel");
});

async function deleteFighter(fighter) {
  const ok = await askConfirm({
    title: `Delete ${fighter.name}?`,
    text: "Their card, record and rematch results will be removed. You can't undo this.",
    okLabel: "Delete",
    image: fighter.portrait,
  });
  if (!ok) return;

  saveFighters(loadFighters().filter((f) => f.id !== fighter.id));

  // Forget every matchup they were part of.
  const matchups = loadMatchups();
  for (const [key, matchup] of Object.entries(matchups)) {
    if (matchup.ids?.includes(fighter.id)) delete matchups[key];
  }
  saveMatchups(matchups);

  // If they were in the last fight, forget that too.
  const last = loadLastFight();
  if (last && (toId(last.nameA) === fighter.id || toId(last.nameB) === fighter.id)) {
    saveLastFight(null);
    arenaShowsLastFight = false;
  }

  renderDex();
  dexTitle.focus(); // the button that had focus is gone
}

async function clearDex() {
  const count = loadFighters().length;
  const ok = await askConfirm({
    title: "Clear your Battle Dex?",
    text: `All ${count} ${count === 1 ? "fighter" : "fighters"}, their records and rematch results will be deleted. You can't undo this.`,
    okLabel: "Clear all",
  });
  if (!ok) return;

  saveFighters([]);
  saveMatchups({});
  saveLastFight(null);
  arenaShowsLastFight = false;
  renderDex();
  dexTitle.focus();
}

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
// `savedWinner` ("A" or "B") is only sent for a rematch, so the judge keeps the same winner.
async function requestVerdict(fighterA, fighterB, savedWinner) {
  const res = await fetch("/api/fight", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fighterA, fighterB, savedWinner }),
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
    savePortrait(name, src); // always save to the Dex, even if a newer fight has started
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

// Shows a fighter's saved portrait, or the "?" if they don't have one yet.
// A fighter's portrait from the Dex, or one drawn earlier this visit.
const knownPortrait = (name) => findFighter(name)?.portrait ?? drawnPortraits.get(toId(name));

function showSavedPortrait(box, name) {
  const saved = knownPortrait(name);
  if (saved) {
    setPortrait(box, "image", { src: saved, name });
  } else {
    setPortrait(box, "empty");
  }
}

// Draws only the fighters who don't have a saved portrait yet (saved ones cost nothing).
// Both at the same time. allSettled means one failing never cancels the other.
function loadPortraits(nameA, nameB, fightId) {
  const corners = [[portraitA, nameA], [portraitB, nameB]];
  const jobs = corners
    .filter(([, name]) => !knownPortrait(name))
    .map(([box, name]) => loadPortrait(box, name, fightId));
  return Promise.allSettled(jobs);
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
  arenaShowsLastFight = false;
  showSavedPortrait(portraitA, nameA);
  showSavedPortrait(portraitB, nameB);

  fightBtn.disabled = true;
  const stopLoading = startLoading();

  try {
    const verdict = await requestVerdict(nameA, nameB, savedWinnerFor(nameA, nameB));
    stopLoading();
    const fight = { nameA, nameB, verdict };
    recordFight(fight);
    // If "New fight" was pressed while waiting, the result is kept but not shown.
    if (fightId !== currentFight) return;
    shownFight = fight;
    showVerdict(verdict);
    updateSaveRow();
    arenaShowsLastFight = true;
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

// ---------- Views: arena and Battle Dex ----------
function showView(name) {
  const showDex = name === "dex";
  arenaView.hidden = showDex;
  dexView.hidden = !showDex;
  dexOpenBtn.hidden = showDex;
  if (showDex) {
    renderDex();
    dexTitle.focus();
  }
  window.scrollTo(0, 0);
}

// Clears both corners and the verdict, ready for a brand new fight.
function resetArena() {
  currentFight++; // anything still loading for the old fight won't be shown
  arenaShowsLastFight = false;
  shownFight = null;
  saveRow.hidden = true;
  inputA.value = "";
  inputB.value = "";
  setPortrait(portraitA, "empty");
  setPortrait(portraitB, "empty");
  verdictBox.hidden = true;
  clearMessage();
}

function newFight() {
  resetArena();
  showView("arena");
  inputA.focus();
}

// Shows the most recent fight again: both fighters, their portraits and the verdict.
function backToLastFight() {
  const last = loadLastFight();
  showView("arena");
  if (!arenaShowsLastFight && last) {
    resetArena();
    inputA.value = last.nameA;
    inputB.value = last.nameB;
    showSavedPortrait(portraitA, last.nameA);
    showSavedPortrait(portraitB, last.nameB);
    shownFight = last;
    showVerdict(last.verdict);
    updateSaveRow();
    arenaShowsLastFight = true;
  }
  fightBtn.focus();
}

// "Fight" button on a Dex card: put that fighter in the first empty corner.
function pickFighter(fighter) {
  // A fight is on screen (or still loading), so picking someone starts a new one.
  if (!verdictBox.hidden || fightBtn.disabled) resetArena();

  // First empty corner. If both are full, replace the Blue corner.
  const useRed = inputA.value.trim() === "";
  const [input, box, otherInput] = useRed
    ? [inputA, portraitA, inputB]
    : [inputB, portraitB, inputA];

  showView("arena");

  if (toId(otherInput.value) === fighter.id) {
    showError(`${fighter.name} is already in the ring. Pick someone else!`);
    return;
  }

  input.value = fighter.name;
  showSavedPortrait(box, fighter.name);
  clearMessage();

  // Jump to the next thing to do: the other corner if it's empty, otherwise FIGHT.
  if (otherInput.value.trim() === "") otherInput.focus();
  else fightBtn.focus();
}

// ---------- Draw the Battle Dex ----------
function makeCard(fighter) {
  const card = make("li", "dex-card");

  const art = make("div", "dex-card__portrait");
  if (fighter.portrait) {
    const img = document.createElement("img");
    img.src = fighter.portrait;
    img.alt = ""; // the name is right underneath
    art.append(img);
  } else {
    art.textContent = [...fighter.name][0].toUpperCase(); // first letter until a portrait exists
  }

  const pick = make("button", "dex-card__fight", "Fight");
  pick.type = "button";
  pick.setAttribute("aria-label", `Pick ${fighter.name} to fight`);
  pick.addEventListener("click", () => pickFighter(fighter));

  const remove = make("button", "dex-card__delete", "✕");
  remove.type = "button";
  remove.setAttribute("aria-label", `Delete ${fighter.name}`);
  remove.addEventListener("click", () => deleteFighter(fighter));

  card.append(art, make("p", "dex-card__name", fighter.name), pick, remove);
  return card;
}

function renderDex() {
  // Newest first
  const fighters = loadFighters().sort((x, y) => y.createdAt - x.createdAt);

  dexGrid.replaceChildren(...fighters.map(makeCard));
  dexCount.textContent = `${fighters.length} ${fighters.length === 1 ? "fighter" : "fighters"}`;
  dexEmpty.hidden = fighters.length > 0;
  clearDexBtn.hidden = fighters.length === 0;
  lastFightBtn.hidden = !loadLastFight();
  updateSaveRow(); // a save or delete can change what the verdict's save row says
}

// ---------- Wire up the buttons ----------
fightBtn.addEventListener("click", startFight);
dexOpenBtn.addEventListener("click", () => showView("dex"));
newFightBtn.addEventListener("click", newFight);
lastFightBtn.addEventListener("click", backToLastFight);
clearDexBtn.addEventListener("click", clearDex);
saveABtn.addEventListener("click", () => saveShownFighter("A"));
saveBBtn.addEventListener("click", () => saveShownFighter("B"));

for (const [input, box] of [[inputA, portraitA], [inputB, portraitB]]) {
  // Pressing Enter in either box starts the fight too.
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !fightBtn.disabled) startFight();
  });

  // Typing a new name means the old portrait in that corner no longer fits.
  input.addEventListener("input", () => {
    if (!fightBtn.disabled) {
      arenaShowsLastFight = false;
      setPortrait(box, "empty");
    }
  });
}

renderDex();
