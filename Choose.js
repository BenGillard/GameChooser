let allGames = [];
let remainingGames = [];
let askedQuestions = new Set();

// Friendly labels for your CSV columns
const questionPrompts = {
  PlayerCount: "How many players are playing?",
  TimeLimit: "What is the maximum time you have (in minutes)?",
  Complexity: "How complex should the rules be?",
  Components: "How many pieces/components do you want to set up?",
  Type: "What style of game are you in the mood for?",
  Competition: "Competitive or Cooperative?",
  Team: "Individual play or Teams?",
  Deduction: "Include deduction / hidden-info mechanics?",
  Card: "Should it be a card-based game?",
  Board: "Should it use a game board?",
  Symmetrical: "Should everyone be playing for the same objective?",
  Theme: "Pick a theme:"
};

// Load the CSV on startup
Papa.parse("GamesData.csv", {
  download: true,
  header: true,
  dynamicTyping: true, // Automatically converts numbers like Player_min to integers
  skipEmptyLines: true,
  complete: function(results) {
    allGames = results.data;
    resetApp();
  }
});

function resetApp() {
  remainingGames = [...allGames];
  askedQuestions.clear();
  updateCounter();
  nextQuestion();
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
    .map(g => `<li><strong>${g.Game}</strong> (${g.Player_min}–${g.Player_max}p, ${g.Time_min}–${g.Time_max}m)</li>`)
    .join("");
}

function nextQuestion() {
  const titleEl = document.getElementById("question-title");
  const optionsEl = document.getElementById("options-container");
  optionsEl.innerHTML = "";

  // Stop if we're down to 1 or 0 games
  if (remainingGames.length <= 1) {
    titleEl.textContent = remainingGames.length === 1 
      ? `🎉 You should play: ${remainingGames[0].Game}!` 
      : "No games match all those filters!";
    return;
  }

  // 1. Ask Player Count first
  if (!askedQuestions.has("PlayerCount")) {
    titleEl.textContent = questionPrompts.PlayerCount;
    const validCounts =;
    validCounts.forEach(num => {
      addButton(`${num} ${num === 1 ? 'Player' : 'Players'}`, () => {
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
    const timeBuckets =;
    timeBuckets.forEach(mins => {
      addButton(`Up to ${mins} mins`, () => {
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

    // Get unique non-NA values in remaining games
    const values = [...new Set(remainingGames.map(g => g[col]).filter(v => v && v !== "NA"))];
    
    // Only ask if there are at least 2 distinct choices left (and not 25+ unique themes unless near the end)
    if (values.length > 1) {
      // Score measures how evenly the column splits the remaining games (closer to 50/50 split = lower score)
      const idealGroupSize = remainingGames.length / values.length;
      const largestGroup = Math.max(...values.map(val => remainingGames.filter(g => g[col] === val).length));
      const score = Math.abs(largestGroup - idealGroupSize);

      // Save Theme for later if there are still tons of unique themes
      if (col === "Theme" && values.length > 6 && remainingGames.length > 8) continue;

      if (score < bestScore) {
        bestScore = score;
        bestCol = col;
        bestChoices = values;
      }
    }
  }

  if (!bestCol) {
    titleEl.textContent = `Done! ${remainingGames.length} great options left (click the bar above to view them).`;
    return;
  }

  // Render the dynamically chosen question
  titleEl.textContent = questionPrompts[bestCol] || `Filter by ${bestCol}:`;
  bestChoices.sort().forEach(choice => {
    addButton(choice, () => {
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
    askedQuestions.add(colName);
    nextQuestion();
  };
  document.getElementById("options-container").appendChild(btn);
}

function finishStep() {
  updateCounter();
  nextQuestion();
}