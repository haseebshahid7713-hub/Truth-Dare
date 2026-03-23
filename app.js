const TRUTH_API_URL = "https://api.truthordarebot.xyz/v1/truth";
const DARE_API_URL = "https://api.truthordarebot.xyz/v1/dare";
const UPDATE_BATCH_SIZE = 6;

const fallbackTruths = [
  "What's a small habit you'd like to improve?",
  "What's the last thing that made you laugh out loud?",
  "If you could redo one day, which would it be?",
  "What's your most-used emoji?",
  "What's a secret talent you have?",
  "What's something you've changed your mind about lately?",
  "What would you do with an extra hour every day?",
  "Who's the last person you texted?",
];

const fallbackDares = [
  "Do your best impression of a game show host.",
  "Speak in rhyme for the next round.",
  "Swap seats with the person on your right.",
  "Show the last photo in your camera roll.",
  "Create a 10-second dance move and teach it.",
  "Give a dramatic reading of a random text.",
  "Balance something on your head for 10 seconds.",
  "Act like a robot until your next turn.",
];

class PromptDeck {
  constructor(items) {
    this.items = [...items];
    this.pool = [];
    this.seen = new Set();
  }

  next() {
    if (this.pool.length === 0) {
      this.pool = this.items.filter((item) => !this.seen.has(item));
      this._shuffle(this.pool);
    }
    if (this.pool.length === 0) {
      return null;
    }
    const prompt = this.pool.pop();
    this.seen.add(prompt);
    return prompt;
  }

  addItems(newItems) {
    const existing = new Set(this.items);
    newItems.forEach((item) => {
      if (!existing.has(item)) {
        this.items.push(item);
        existing.add(item);
      }
    });
    this.pool = [];
  }

  _shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }
}

const elements = {
  playerCount: document.getElementById("playerCount"),
  playerInputs: document.getElementById("playerInputs"),
  startGame: document.getElementById("startGame"),
  turnLabel: document.getElementById("turnLabel"),
  noRepeatToggle: document.getElementById("noRepeatToggle"),
  promptText: document.getElementById("promptText"),
  truthBtn: document.getElementById("truthBtn"),
  dareBtn: document.getElementById("dareBtn"),
  nextBtn: document.getElementById("nextBtn"),
  resetGame: document.getElementById("resetGame"),
  updateBtn: document.getElementById("updateBtn"),
  statusText: document.getElementById("statusText"),
};

const state = {
  players: ["Player 1", "Player 2"],
  turn: 0,
  noRepeat: false,
  truths: new PromptDeck(fallbackTruths),
  dares: new PromptDeck(fallbackDares),
};

function pickRandomTurn() {
  if (state.players.length === 0) {
    return 0;
  }
  if (!state.noRepeat || state.players.length === 1) {
    return Math.floor(Math.random() * state.players.length);
  }
  let pick = Math.floor(Math.random() * state.players.length);
  while (pick === state.turn) {
    pick = Math.floor(Math.random() * state.players.length);
  }
  return pick;
}

function setTurnLabel(text, shuffling = false) {
  elements.turnLabel.textContent = text;
  elements.turnLabel.classList.toggle("shuffling", shuffling);
}

function buildPlayerInputs() {
  const count = Number(elements.playerCount.value);
  elements.playerInputs.innerHTML = "";
  for (let i = 0; i < count; i += 1) {
    const wrapper = document.createElement("div");
    wrapper.className = "player-input";

    const label = document.createElement("span");
    label.textContent = `Player ${i + 1}`;

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = `Player ${i + 1}`;
    input.setAttribute("data-player", String(i));

    wrapper.append(label, input);
    elements.playerInputs.appendChild(wrapper);
  }
}

function setPrompt(text) {
  elements.promptText.textContent = text;
}

function setStatus(text) {
  elements.statusText.textContent = text;
}

function enableGameButtons(enabled) {
  elements.truthBtn.disabled = !enabled;
  elements.dareBtn.disabled = !enabled;
  elements.nextBtn.disabled = true;
}

function startGame() {
  const inputs = [...elements.playerInputs.querySelectorAll("input")];
  state.players = inputs.map((input, index) => {
    const name = input.value.trim();
    return name || `Player ${index + 1}`;
  });
  state.turn = pickRandomTurn();
  setTurnLabel(`${state.players[state.turn]}'s turn`);
  setPrompt("Choose Truth or Dare to begin.");
  enableGameButtons(true);
  setStatus("Ready for round one.");
}

function pickTruth() {
  const prompt = state.truths.next();
  if (!prompt) {
    setPrompt("No more truth prompts. Tap Update to fetch more.");
    elements.nextBtn.disabled = true;
    return;
  }
  setPrompt(`Truth: ${prompt}`);
  elements.nextBtn.disabled = false;
}

function pickDare() {
  const prompt = state.dares.next();
  if (!prompt) {
    setPrompt("No more dare prompts. Tap Update to fetch more.");
    elements.nextBtn.disabled = true;
    return;
  }
  setPrompt(`Dare: ${prompt}`);
  elements.nextBtn.disabled = false;
}

function nextTurn() {
  enableGameButtons(false);
  setTurnLabel("Shuffling...", true);
  setPrompt("Passing the phone...");
  setTimeout(() => {
    state.turn = pickRandomTurn();
    setTurnLabel(`${state.players[state.turn]}'s turn`);
    setPrompt("Choose Truth or Dare.");
    enableGameButtons(true);
  }, 900);
}

function resetGame() {
  elements.playerCount.value = "2";
  buildPlayerInputs();
  state.players = ["Player 1", "Player 2"];
  state.turn = 0;
  setTurnLabel("Enter names to start");
  setPrompt("Choose Truth or Dare to begin.");
  enableGameButtons(false);
  setStatus("Ready for round one.");
}

async function fetchPrompt(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    return data && data.question ? String(data.question).trim() : null;
  } catch (error) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function updateFromInternet() {
  setStatus("Updating prompts...");
  let newTruths = 0;
  let newDares = 0;
  for (let i = 0; i < UPDATE_BATCH_SIZE; i += 1) {
    const [truth, dare] = await Promise.all([
      fetchPrompt(TRUTH_API_URL),
      fetchPrompt(DARE_API_URL),
    ]);
    if (truth) {
      state.truths.addItems([truth]);
      newTruths += 1;
    }
    if (dare) {
      state.dares.addItems([dare]);
      newDares += 1;
    }
  }

  if (newTruths === 0 && newDares === 0) {
    setStatus("No new prompts found. Check your connection and try again.");
    return;
  }
  setStatus(`Updated: +${newTruths} truths, +${newDares} dares`);
}

elements.playerCount.addEventListener("change", buildPlayerInputs);
elements.startGame.addEventListener("click", startGame);
elements.truthBtn.addEventListener("click", pickTruth);
elements.dareBtn.addEventListener("click", pickDare);
elements.nextBtn.addEventListener("click", nextTurn);
elements.resetGame.addEventListener("click", resetGame);
elements.updateBtn.addEventListener("click", updateFromInternet);
elements.noRepeatToggle.addEventListener("change", () => {
  state.noRepeat = elements.noRepeatToggle.checked;
});

buildPlayerInputs();
setPrompt("Choose Truth or Dare to begin.");
