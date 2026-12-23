/**
 * grammar.js - Finalized Logic and Syntax
 */

let placementDossier = null;
let currentAudience = null;
let currentLevel = null;
let currentLevelSuffix = "-"; // Track the current suffix globally
let allQuestionsData = null;
let currentQuestions = [];
let currentQuestionIndex = 0;

let logLikelihoodRatio = 0.0;
const BOUNDARY_A = 1.5;
const BOUNDARY_B = -1.5;
const LLR_CORRECT = 0.47;
const LLR_INCORRECT = -0.91;

const SUB_LEVEL_LADDER = [
  "A1-",
  "A1.1",
  "A1.2",
  "A1.2+",
  "A2-",
  "A2.1",
  "A2.2",
  "A2.2+",
  "B1-",
  "B1.1",
  "B1.2",
  "B1.2+",
  "B2-",
  "B2.1",
  "B2.2",
  "B2.2+",
  "C1-",
  "C1.1",
  "C1.2",
  "C1.2+",
  "C2-",
  "C2.1",
  "C2.2",
  "C2.2+",
];

let grammarSessionLog = [];
let questionShownAt = 0; // Used to time each answer

// Short easier set at the end, used only to measure effort (never the level)
let isSpeedCheck = false;
const SPEED_CHECK_RANGE = 4; // Same range the report uses for its comparison

window.onload = function () {
  const savedData = localStorage.getItem("placement_dossier");
  if (!savedData) {
    window.location.href = "index.html";
    return;
  }
  placementDossier = JSON.parse(savedData);
  currentAudience = placementDossier.audience;

  // MAP STARTING POINT: One step lower than Listening,
  // except Below A1 and A1, which both start at the lowest rung
  const listeningResult = placementDossier.listeningLevelReached || "B2";

  const startMapping = {
    "Below A1": "A1-", // Failed all listening: start at the lowest rung
    A1: "A1-",
    A2: "A1.2+", // One step below A2-
    B1: "A2.2+", // One step below B1-
    B2: "B1.2+", // One step below B2-
    C1: "B2.2+", // One step below C1-
    C2: "C1.2+", // One step below C2-, so effort can be measured at every C2 level
  };

  currentLevel = startMapping[listeningResult] || "B1.2+";

  // Update internal trackers to match the mapping
  const match = currentLevel.match(/^([A-C][1-2])(.*)$/);
  if (match) {
    currentLevel = match[1];
    currentLevelSuffix = match[2];
  }

  console.log(
    `Handshake Successful: Listening was ${listeningResult}. Grammar starting at ${currentLevel}${currentLevelSuffix}`,
  );
};

async function startGrammarTest() {
  try {
    const response = await fetch("data/questions_uoe.json");
    allQuestionsData = await response.json();
    Object.values(allQuestionsData[currentAudience] || {}).forEach(
      shuffleOptions,
    );

    document
      .getElementById("welcomeScreen")
      .style.setProperty("display", "none", "important");
    document
      .getElementById("testScreen")
      .style.setProperty("display", "flex", "important");

    transitionToState(currentLevel + currentLevelSuffix);
  } catch (error) {
    console.error("Data Load Error:", error);
  }
}

function loadLevelQuestions(subLevelKey) {
  const dataBlock = allQuestionsData[currentAudience];
  currentQuestions = dataBlock ? dataBlock[subLevelKey] : [];

  if (!currentQuestions || currentQuestions.length === 0) {
    console.warn("No questions found for sub-level:", subLevelKey);
    finalizeTest();
    return;
  }
  showQuestion();
}

function showQuestion() {
  const q = currentQuestions[currentQuestionIndex];
  if (!q) {
    finalizeTest();
    return;
  }

  questionShownAt = Date.now();
  const container = document.getElementById("testUI");
  const optionsHTML = q.options
    .map(
      (opt) =>
        `<button class="option-btn" onclick="handleAnswer('${opt.replace(/'/g, "\\'")}')">${opt}</button>`,
    )
    .join("");

  container.innerHTML = `
    <div style="text-align: center; max-width: 700px; margin: 0 auto;">
    <p style="color: #3498db; font-weight: 600; margin-bottom: 10px;">
            Click the right answer to fill the gap. You can click the Pass button if you don't know the answer.
        </p>
        <p style="color: #7f8c8d;">SECTION 2: USE OF ENGLISH</p>
        <h2 style="margin: 20px 0 40px;">${q.text}</h2>
        <div class="options-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">${optionsHTML}</div>
       <button class="option-btn" style="margin-top: 20px;" onclick="handleAnswer(null)">Pass</button>
    </div>
  `;
}

function handleAnswer(choice) {
  const q = currentQuestions[currentQuestionIndex];

  // SAFETY: Stop if question is missing
  if (!q) {
    finalizeTest();
    return;
  }

  const isCorrect = choice ? choice.trim().startsWith(q.answer) : false;

  // Speed check answers are logged for the report but do not affect the level
  if (isSpeedCheck) {
    grammarSessionLog.push({
      level: currentLevel,
      subLevel: currentLevel + currentLevelSuffix,
      isCorrect: isCorrect,
      llr: null,
      isSpeedCheck: true,
      point: q.point,
      responseTime: Date.now() - questionShownAt,
      userResponse: choice || "PASSED",
      timestamp: Date.now(),
    });
    currentQuestionIndex++;
    if (currentQuestionIndex < currentQuestions.length) {
      showQuestion();
    } else {
      finalizeTest();
    }
    return;
  }

  logLikelihoodRatio += isCorrect ? LLR_CORRECT : LLR_INCORRECT;

  console.log(`--- DEBUG TRACE ---`);
  console.log(
    `Level: ${currentLevel}${currentLevelSuffix} | Q#: ${currentQuestionIndex + 1}/${currentQuestions.length}`,
  );
  console.log(`New LLR: ${logLikelihoodRatio.toFixed(2)}`);

  grammarSessionLog.push({
    level: currentLevel,
    subLevel: currentLevel + currentLevelSuffix,
    isCorrect: isCorrect,
    llr: logLikelihoodRatio,
    point: q.point,
    responseTime: Date.now() - questionShownAt,
    userResponse: choice || "PASSED",
    timestamp: Date.now(),
  });

  // 1. Check for promotion (Level Up)
  if (logLikelihoodRatio >= BOUNDARY_A) {
    const currentIndex = SUB_LEVEL_LADDER.indexOf(
      currentLevel + currentLevelSuffix,
    );
    if (currentIndex >= SUB_LEVEL_LADDER.length - 1) {
      finalizeTest(); // Reached the C2.2+ ceiling
    } else {
      handleLevelUp();
    }
    return; // Stop execution here so we don't increment the index
  }

  // 2. Check for demotion (Level Down)
  if (logLikelihoodRatio <= BOUNDARY_B) {
    handleLevelDown();
    return; // Stop execution
  }

  // 3. Increment or End if out of questions
  currentQuestionIndex++;
  if (currentQuestionIndex < currentQuestions.length) {
    showQuestion();
  } else {
    // If we finished the questions but didn't hit a boundary
    if (logLikelihoodRatio > 0) {
      const currentIndex = SUB_LEVEL_LADDER.indexOf(
        currentLevel + currentLevelSuffix,
      );
      if (currentIndex >= SUB_LEVEL_LADDER.length - 1) {
        finalizeTest();
      } else {
        handleLevelUp();
      }
    } else {
      // Not passed (e.g. 3 out of 5): treat it as a fail so the soft landing applies
      handleLevelDown();
    }
  }
}

function handleLevelUp() {
  let currentFull = currentLevel + currentLevelSuffix;
  let idx = SUB_LEVEL_LADDER.indexOf(currentFull);

  // If the next rung was already failed on the way down, stop here. Asking the
  // same questions again could place the student too high.
  if (hasFailedLevel(SUB_LEVEL_LADDER[idx + 1])) {
    console.log("Next level already failed. Finalizing.");
    finalizeTest();
    return;
  }

  // CLIMB LOGIC: If there is a next rung, take it.
  if (idx >= 0 && idx < SUB_LEVEL_LADDER.length - 1) {
    console.log(`Advancing: ${currentFull} -> ${SUB_LEVEL_LADDER[idx + 1]}`);
    transitionToState(SUB_LEVEL_LADDER[idx + 1]);
  } else {
    // Reached C2.2+
    finalizeTest();
  }
}

/**
 * True if the student has already taken this sub-level and not passed it.
 */
function hasFailedLevel(subLevel) {
  const rungLogs = grammarSessionLog.filter((l) => l.subLevel === subLevel);
  return rungLogs.length > 0 && rungLogs[rungLogs.length - 1].llr <= 0;
}

function handleLevelDown() {
  let currentFull = currentLevel + currentLevelSuffix;
  let idx = SUB_LEVEL_LADDER.indexOf(currentFull);

  // 1. Identify the "Anchor" levels (the starts of CEFR bands)
  const anchors = ["C2.1", "C1.1", "B2.1", "B1.1", "A2.1", "A1.1", "A1-"];

  // 2. Find the next logical anchor below the current level
  let nextAnchor = null;
  for (let anchor of anchors) {
    if (SUB_LEVEL_LADDER.indexOf(anchor) < idx) {
      nextAnchor = anchor;
      break;
    }
  }

  // 3. If an anchor exists below AND user hasn't already passed a level, drop down
  // Check if they've passed anything by seeing if 'highestPassed' would still be 'A1-'
  const hasPassedAnything = grammarSessionLog.some((log) => {
    const rungLogs = grammarSessionLog.filter(
      (l) => l.subLevel === log.subLevel,
    );
    return rungLogs[rungLogs.length - 1].llr > 0;
  });

  if (nextAnchor && !hasPassedAnything) {
    console.log(
      `Soft Landing: Failed ${currentFull}, dropping to anchor ${nextAnchor}`,
    );
    transitionToState(nextAnchor);
  } else {
    // If there are no more anchors, or they already established a "high water mark"
    // and are now just failing a higher level, stop.
    console.log("No further levels to test or floor reached. Finalizing.");
    finalizeTest();
  }
}

function transitionToState(stateName) {
  const targetLevelPrefix = stateName.split(/[.\-+]/)[0];

  // Update internal tracking
  const match = stateName.match(/^([A-C][1-2])(.*)$/);
  if (match) {
    currentLevel = match[1];
    currentLevelSuffix = match[2]; // e.g., ".1"
    currentQuestionIndex = 0; // Always reset for new JSON key
    logLikelihoodRatio = 0.0;
    loadLevelQuestions(stateName);
  }
}

/**
 * Returns the highest sub-level passed, or null. Ignores speed check answers.
 */
function getHighestPassed() {
  let highestPassed = null;
  SUB_LEVEL_LADDER.forEach((rung) => {
    const rungLogs = grammarSessionLog.filter(
      (l) => l.subLevel === rung && !l.isSpeedCheck,
    );
    if (rungLogs.length > 0 && rungLogs[rungLogs.length - 1].llr > 0) {
      highestPassed = rung;
    }
  });
  return highestPassed;
}

/**
 * The report measures effort by comparing speed at the final level with speed
 * at easier levels. If the student has no correct answers at easier levels,
 * returns the sub-level just below their final one. Otherwise returns null.
 */
function getSpeedCheckLevel() {
  const finalIdx = SUB_LEVEL_LADDER.indexOf(getHighestPassed());
  if (finalIdx <= 0) return null; // Nothing passed, or no easier level exists

  const hasEasierAnswers = grammarSessionLog.some((l) => {
    const idx = SUB_LEVEL_LADDER.indexOf(l.subLevel);
    return (
      l.isCorrect && idx < finalIdx && idx >= finalIdx - SPEED_CHECK_RANGE
    );
  });
  if (hasEasierAnswers) return null;

  const rung = SUB_LEVEL_LADDER[finalIdx - 1];
  const questions = allQuestionsData?.[currentAudience]?.[rung];
  return questions && questions.length > 0 ? rung : null;
}

function finalizeTest() {
  if (!isSpeedCheck) {
    const speedCheckLevel = getSpeedCheckLevel();
    if (speedCheckLevel) {
      isSpeedCheck = true;
      transitionToState(speedCheckLevel);
      return;
    }
  }

  const container = document.getElementById("testUI");
  if (container) {
    container.innerHTML =
      "<div style='text-align:center; padding:40px;'><h3>Analysis Complete</h3><p>Generating your pedagogical profile...</p></div>";
  }

  // Award the highest level PASSED. If nothing was passed, the result is "Below A1".
  const finalAward = getHighestPassed() || "Below A1";

  placementDossier.grammarSessionLog = grammarSessionLog;
  placementDossier.finalGrammarLevel = finalAward;
  placementDossier.lastSubLevel = currentLevel + currentLevelSuffix;
  placementDossier.studentName = placementDossier.studentName || "Guest";

  localStorage.setItem("placement_dossier", JSON.stringify(placementDossier));

  const resultsScreen = document.getElementById("resultsReadyScreen");
  const testScreen = document.getElementById("testScreen");

  if (testScreen) {
    testScreen.style.setProperty("display", "none", "important");
  }
  if (resultsScreen) {
    resultsScreen.style.setProperty("display", "flex", "important");
    resultsScreen.classList.remove("hidden");
  }
}

/**
 * Shuffles the answer options of a set of questions and re-letters them.
 * The correct letters are dealt evenly across the set, so always clicking the
 * same letter can never pass it.
 */
function shuffleOptions(questions) {
  const letters = ["A", "B", "C", "D"];
  const deck = [];
  while (deck.length < questions.length) {
    const round = [...letters];
    shuffleArray(round);
    deck.push(...round);
  }
  deck.length = questions.length;
  shuffleArray(deck);

  questions.forEach((q, i) => {
    const correct = q.options.find((opt) => opt.startsWith(q.answer));
    if (!correct || q.options.length !== letters.length) return;
    const separator = correct.charAt(1); // "." or ")"
    const others = q.options.filter((opt) => opt !== correct);
    shuffleArray(others);
    others.splice(letters.indexOf(deck[i]), 0, correct);
    q.options = others.map(
      (opt, n) => `${letters[n]}${separator} ${opt.slice(2).trim()}`,
    );
    q.answer = deck[i];
  });
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

/**
 * Navigates the student to the final report page.
 */
function goToReport() {
  window.location.href = "report.html";
}
