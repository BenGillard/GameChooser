let allGames = [];
let remainingGames = [];
let askedQuestions = new Set();
let stepCount = 0;
const totalSpaces = 8;
let history = [];

const questionPrompts = {
  PlayerCount: "How many players are playing?",
  TimeLimit: "What is the maximum time you have (in minutes)?",
  Complexity: "How complex should the rules be?",
  Components: "How busy do you want the set up to be?",
  Type: "What style of game are you in the mood for?",
  Competition: "Competitive or Cooperative?",
  Team: "Individual play or Teams?",
  Deduction: "Include deduction / hidden-info mechanics?",
  Card: "Should it be a card-based game?",
  Board: "Should it use a game board?",
  Symmetrical: "Should everyone start be targeting the same objective?",
  Theme: "Pick a theme:"
};

// import the CSV data and parse it into an array of game objects
fetch("GamesData.csv")
  .then(response => {
    if (!response.ok) throw new Error("Could not find GamesData.csv");
    return response.text();
  })
  .then(csvText => {
    const lines = csvText.trim().split(/\r?\n/);
    const headers = lines[0].split(",");
    
    allGames = lines.slice(1).map(line => {
      const values = line.split(",");
      const gameObj = {};
      headers.forEach((header, index) => {
        const val = values[index]?.trim();
        // Convert numeric columns to actual numbers
        gameObj[header.trim()] = ["Player_min", "Player_max", "Time_min", "Time_max"].includes(header.trim())
          ? Number(val)
          : val;
      });
      return gameObj;
    });

    resetApp();
  })
  .catch(err => {
    document.getElementById("question-title").textContent = "Error: " + err.message;
    console.error(err);
  });

function resetApp() {
  remainingGames = [...allGames];
  askedQuestions.clear();
  stepCount = 0;
  history = [];
  updateUndoButton();
  updatePawn(false);
  updateCounter();
  nextQuestion();
}

function saveState() {
  history.push({
    remainingGames: [...remainingGames],
    askedQuestions: new Set(askedQuestions),
    stepCount: stepCount
  });
  updateUndoButton();
}

function undoStep() {
  if (history.length === 0) return;

  const previous = history.pop();
  remainingGames = previous.remainingGames;
  askedQuestions = previous.askedQuestions;
  stepCount = previous.stepCount;

  updateUndoButton();
  updatePawn(false);
  updateCounter();
  nextQuestion();
}

function updateUndoButton() {
  const undoBtn = document.getElementById("undo-btn");
  if (undoBtn) {
    undoBtn.disabled = history.length === 0;
  }
}


function updatePawn(isFinished = false) {
  const pawn = document.getElementById("board-pawn");
  const spaces = document.querySelectorAll(".board-space");
  
  // Jump straight to the final star space if a winner is reached
  const currentIndex = isFinished 
    ? totalSpaces - 1 
    : Math.min(stepCount, totalSpaces - 2);

  // Center the pawn over the active space
  const percent = ((currentIndex + 0.5) / totalSpaces) * 100;
  pawn.style.left = `${percent}%`;

  spaces.forEach((space, idx) => {
    if (idx <= currentIndex) {
      space.classList.add("visited");
    } else {
      space.classList.remove("visited");
    }
  });
}

function toggleGameList() {
  const listDiv = document.getElementById("game-list");
  const arrow = document.getElementById("toggle-arrow");
  if (listDiv.style.display === "block") {
    listDiv.style.display = "none";
    arrow.textContent = "▼ Show";
  } else {
    listDiv.style.display = "block";
    arrow.textContent = "▲ Hide";
  }
}

function updateCounter() {
  document.getElementById("counter-text").textContent = 
    `${remainingGames.length} ${remainingGames.length === 1 ? 'game' : 'games'} remaining`;
  
  const ul = document.getElementById("game-names");
  ul.innerHTML = remainingGames
    .map(g => `<li><strong>${g.Game}</strong></li>`)
    .join("");
}

function nextQuestion() {
  const titleEl = document.getElementById("question-title");
  const optionsEl = document.getElementById("options-container");
  optionsEl.innerHTML = "";

  if (remainingGames.length <= 1) {
  updatePawn(true);
  titleEl.textContent = remainingGames.length === 1 
    ? `🎉 You should play: ${remainingGames[0].Game}!` 
    : "No games match all those filters!";
  return;
}


  // 1. Ask Player Count first
  if (!askedQuestions.has("PlayerCount")) {
    titleEl.textContent = questionPrompts.PlayerCount;
    const validCounts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16];
    validCounts.forEach(num => {
      addButton(`${num} ${num === 1 ? 'Player' : 'Players'}`, () => {
        saveState();
        remainingGames = remainingGames.filter(g => g.Player_min <= num && g.Player_max >= num);
        askedQuestions.add("PlayerCount");
        finishStep();
      });
    });
    return;
  }

  // 2. Ask Time Limit second
  if (!askedQuestions.has("TimeLimit")) {
    titleEl.textContent = questionPrompts.TimeLimit;
    const timeBuckets = [15, 30, 45, 60, 90, 120];
    timeBuckets.forEach(mins => {
      addButton(`Up to ${mins} mins`, () => {
        saveState();
        remainingGames = remainingGames.filter(g => g.Time_min <= mins);
        askedQuestions.add("TimeLimit");
        finishStep();
      });
    });
    addSkipButton("TimeLimit");
    return;
  }

  // 3. Dynamically pick the best remaining categorical column
  const candidateCols = ["Complexity", "Type", "Competition", "Team", "Deduction", "Card", "Board", "Components", "Symmetrical", "Theme"];
  
  let bestCol = null;
  let bestChoices = [];
  let bestScore = Infinity;

  for (const col of candidateCols) {
    if (askedQuestions.has(col)) continue;

    const values = [...new Set(remainingGames.map(g => g[col]).filter(v => v && v !== "NA"))];
    
    if (values.length > 1) {
      const idealGroupSize = remainingGames.length / values.length;
      const largestGroup = Math.max(...values.map(val => remainingGames.filter(g => g[col] === val).length));
      const score = Math.abs(largestGroup - idealGroupSize);

      if (col === "Theme" && values.length > 6 && remainingGames.length > 8) continue;

      if (score < bestScore) {
        bestScore = score;
        bestCol = col;
        bestChoices = values;
      }
    }
  }

  if (!bestCol) {
    updatePawn(true);
    titleEl.textContent = `Done! ${remainingGames.length} great options left (click the bar above to view them).`;
    return;
  }

  titleEl.textContent = questionPrompts[bestCol] || `Filter by ${bestCol}:`;
  bestChoices.sort().forEach(choice => {
    addButton(choice, () => {
      saveState();
      remainingGames = remainingGames.filter(g => g[bestCol] === choice);
      askedQuestions.add(bestCol);
      finishStep();
    });
  });
  addSkipButton(bestCol);
}

function addButton(label, onClick) {
  const btn = document.createElement("button");
  btn.className = "choice-btn";
  btn.textContent = label;
  btn.onclick = onClick;
  document.getElementById("options-container").appendChild(btn);
}

function addSkipButton(colName) {
  const btn = document.createElement("button");
  btn.className = "skip-btn";
  btn.textContent = "No preference →";
  btn.onclick = () => {
    saveState();
    askedQuestions.add(colName);
    stepCount++;
    updatePawn(false);
    nextQuestion();
  };
  document.getElementById("options-container").appendChild(btn);
}

function finishStep() {
  stepCount++;
  updatePawn(false);
  updateCounter();
  nextQuestion();
}