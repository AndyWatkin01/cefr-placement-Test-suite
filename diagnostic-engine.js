/**
 * diagnostic-engine.js
 * Turns the results of the listening and grammar tests into the text of the report.
 * It never changes the levels. All the wording the report can show is in REPORT_TEXT.
 */

const REPORT_BANDS = ["Below A1", "A1", "A2", "B1", "B2", "C1", "C2"];

const REPORT_LADDER = REPORT_BANDS.slice(1).flatMap((band) => [
  `${band}-`,
  `${band}.1`,
  `${band}.2`,
  `${band}.2+`,
]);

const REPORT_TEXT = {
  listeningLevel: {
    "Below A1":
      "You are at the start of your English journey. You may recognize some words when people speak very slowly.",
    A1: "You can understand very simple information, such as names, prices and times, when people speak slowly and clearly.",
    A2: "You can understand short, clear conversations about everyday things, such as plans, shopping and family.",
    B1: "You can understand the main points when people speak clearly about familiar topics, such as work, school and free time.",
    B2: "You can understand most of what you hear at normal speed, including discussions on topics you know something about.",
    C1: "You can follow long and complex speech, even when ideas are suggested and not said directly.",
    C2: "You can understand almost everything you hear, including fast speech and small differences in meaning.",
  },
  grammarLevel: {
    "Below A1":
      'You are ready to learn your first English structures, such as "I am" and "I have".',
    A1: 'You know simple structures, such as "I am", "She has" and "Do you like...?".',
    A2: "You know everyday grammar for talking about the past, your plans and your daily life.",
    B1: "You know the most common structures for telling stories, giving opinions and talking about possibilities.",
    B2: "You know a wide range of grammar, including conditionals, passives and reported speech.",
    C1: "You know advanced structures for expressing ideas precisely and changing your style.",
    C2: "You know very complex and formal structures.",
  },
  sameLevel: "Listening and grammar are at the same level.",
  listeningHigher:
    "The student understands more than their grammar shows, so they may seem more advanced when speaking. Focus on accuracy.",
  grammarHigher:
    "The student knows more grammar than they can follow in natural speech. Focus on listening.",
  farApart:
    "Talk to the student before deciding. Their listening and grammar results are far apart.",
  highEffort:
    "The student needed a lot of time at this level. Give them time to build confidence before moving up.",
  lowEffort:
    "The student answered comfortably at this level. Watch for signs that they are ready to move up.",
  noEffortData: "Not enough correct answers to measure effort.",
  listeningEffort: [
    "Comfortable. Answered quickly after listening.",
    "Mostly comfortable. Answered a little more slowly than in the sound check.",
    "Some effort. Needed extra time to answer.",
    "High effort. Took much longer than usual to answer and may need extra time or a second listening.",
    "Very high effort. Answers took a long time, so this level is probably the student's limit for now.",
  ],
  grammarEffort: [
    "Comfortable. Answered as quickly as at easier levels.",
    "Mostly comfortable. Answered a little more slowly than at easier levels.",
    "Some effort. Knows the grammar but needs time to think.",
    "High effort. Took much longer than at easier levels, so this grammar may not come easily in conversation.",
    "Very high effort. This level is probably the student's limit for now.",
  ],
  replays: [
    "Usually listened once.",
    "Sometimes listened again.",
    "Often listened twice.",
    "Usually needed to listen more than twice. Practice with short recordings may help.",
  ],
  quick: "Quick. Some mistakes may come from answering too fast.",
  careful: "Careful. Took time over each answer.",
  balanced: "Balanced. Neither rushed nor slow.",
  slowedDown:
    "Slowed down towards the end. The questions may have been getting harder, or the student may have been tired.",
};

// Each limit is the most that still counts for that number of dots (or replay text)
const LISTENING_EFFORT_LIMITS = [1.2, 1.5, 2.0, 2.5];
const GRAMMAR_EFFORT_LIMITS = [1.1, 1.4, 1.7, 2.1];
const REPLAY_LIMITS = [1.1, 1.5, 2.0];

const average = (list) =>
  list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
const unique = (list) => [...new Set(list.filter(Boolean))];
const stepFor = (value, limits) => {
  const i = limits.findIndex((limit) => value <= limit);
  return i === -1 ? limits.length : i;
};
const bandOf = (level) =>
  level === "Below A1" ? level : String(level).slice(0, 2);

const runDiagnosticAnalysis = (dossier) => {
  const listeningLevel = dossier.listeningLevelReached || "Below A1";
  const grammarLevel = dossier.finalGrammarLevel || "Below A1";
  const listeningBand = REPORT_BANDS.indexOf(listeningLevel);
  const grammarBand = REPORT_BANDS.indexOf(bandOf(grammarLevel));
  const grammarIdx = REPORT_LADDER.indexOf(grammarLevel); // -1 = Below A1

  const listeningLog = dossier.rawScores || [];
  const grammarLog = (dossier.grammarSessionLog || []).map((e, i, all) => ({
    ...e,
    idx: REPORT_LADDER.indexOf(e.subLevel),
    seconds:
      (e.responseTime ?? (i ? e.timestamp - all[i - 1].timestamp : 4000)) /
      1000,
  }));
  // The easier questions at the end only measure effort
  const mainLog = grammarLog.filter((e) => !e.isSpeedCheck);

  // ==================== HOW CLEAR THE RESULT IS ====================
  const listeningScores = unique(listeningLog.map((e) => e.level)).map(
    (level) => {
      const answers = listeningLog.filter((e) => e.level === level);
      return {
        level,
        right: answers.filter((e) => e.isCorrect).length,
        total: answers.length,
      };
    },
  );
  const scoreAt = (level) => listeningScores.find((s) => s.level === level);

  const clarity = [];
  const nextBand = REPORT_BANDS[listeningBand + 1];
  const ownScore = scoreAt(listeningLevel);
  const justPassed = ownScore && ownScore.right === 6 && ownScore.total === 8;
  const justMissed = nextBand && scoreAt(nextBand)?.right === 5;
  if (listeningLevel === "C2")
    clarity.push("Listening: the student passed the highest level in the test.");
  if (justMissed)
    clarity.push(`Listening: borderline. The student just missed ${nextBand}.`);
  if (justPassed)
    clarity.push(
      `Listening: the student only just passed ${listeningLevel}, so confirm it in class.`,
    );
  if (clarity.length === 0) clarity.push("Listening: clear result.");

  const nextRung = REPORT_LADDER[grammarIdx + 1];
  const nextRungRight = mainLog.filter(
    (e) => e.subLevel === nextRung && e.isCorrect,
  ).length;
  if (!nextRung)
    clarity.push("Grammar: the student passed the highest level in the test.");
  else if (nextRungRight === 3)
    clarity.push(`Grammar: borderline. The student just missed ${nextRung}.`);
  else clarity.push("Grammar: clear result.");

  // ==================== EFFORT ====================
  // Listening: speed at the level reached compared with the sound check
  const listeningTimes = listeningLog
    .filter((e) => e.isCorrect && e.level === listeningLevel)
    .map((e) => e.responseTime);
  const listeningDots =
    listeningTimes.length && dossier.listeningBaseRT
      ? stepFor(
          average(listeningTimes) / dossier.listeningBaseRT,
          LISTENING_EFFORT_LIMITS,
        ) + 1
      : 0;

  // Grammar: speed at the level reached compared with easier levels
  const easierTimes = grammarLog
    .filter((e) => e.isCorrect && e.idx < grammarIdx && e.idx >= grammarIdx - 4)
    .map((e) => e.seconds);
  const levelTimes = mainLog
    .filter((e) => e.isCorrect && e.idx === grammarIdx)
    .map((e) => e.seconds);
  const easierTime = average(easierTimes);
  const grammarDots =
    easierTime && levelTimes.length
      ? stepFor(average(levelTimes) / easierTime, GRAMMAR_EFFORT_LIMITS) + 1
      : 0;

  const effort = (dots, texts) => ({
    dots,
    text: dots ? texts[dots - 1] : REPORT_TEXT.noEffortData,
  });

  // Average number of times each recording was played
  const plays = {};
  listeningLog.forEach((e) => {
    plays[e.track || e.level] = Math.max(
      plays[e.track || e.level] || 1,
      e.playCount || 1,
    );
  });
  const replays =
    REPORT_TEXT.replays[stepFor(average(Object.values(plays)), REPLAY_LIMITS)];

  // ==================== ANSWERING STYLE ====================
  const wrongChoices = mainLog.filter(
    (e) => !e.isCorrect && e.userResponse !== "PASSED",
  );
  const quickMistakes = wrongChoices.filter(
    (e) => e.seconds < easierTime * 0.85,
  );
  let style = REPORT_TEXT.balanced;
  if (
    wrongChoices.length >= 2 &&
    quickMistakes.length / wrongChoices.length > 0.6
  )
    style = REPORT_TEXT.quick;
  else if (easierTime > 9) style = REPORT_TEXT.careful;
  const seconds = mainLog.map((e) => e.seconds);
  if (
    seconds.length >= 6 &&
    average(seconds.slice(-3)) > average(seconds.slice(0, 3)) * 1.6
  )
    style += ` ${REPORT_TEXT.slowedDown}`;

  // ==================== SUGGESTED CLASS & NEXT STEP ====================
  // The lower of the two levels, to avoid a class that is too difficult
  const classBand = Math.min(listeningBand, grammarBand);
  const suggestedClass =
    classBand === 0 ? "beginners (A1)" : REPORT_BANDS[classBand];
  const gap = listeningBand - grammarBand;
  let classReason = "";
  if (Math.abs(gap) >= 2) classReason = REPORT_TEXT.farApart;
  else if (classBand > 0 && gap === 0) classReason = REPORT_TEXT.sameLevel;
  else if (classBand > 0 && gap === 1) classReason = REPORT_TEXT.listeningHigher;
  else if (classBand > 0 && gap === -1) classReason = REPORT_TEXT.grammarHigher;

  const nextStep = [];
  if (!nextRung)
    nextStep.push("The student passed every grammar level in the test.");
  else if (grammarIdx === -1) nextStep.push("Grammar to start with: A1-.");
  else if (grammarLevel.endsWith("2+"))
    nextStep.push(
      `The student has reached the top of ${bandOf(grammarLevel)} grammar and may soon be ready for ${bandOf(nextRung)}.`,
    );
  else
    nextStep.push(
      `Grammar to start with: ${nextRung}, the next step after the highest one the student passed.`,
    );
  if (listeningDots >= 4 || grammarDots >= 4)
    nextStep.push(REPORT_TEXT.highEffort);
  else if (listeningDots && grammarDots && listeningDots <= 2 && grammarDots <= 2)
    nextStep.push(REPORT_TEXT.lowEffort);

  // ==================== GRAMMAR POINTS ====================
  // Only points up to one level above the result: harder ones can wait
  const missed = grammarLog
    .filter((e) => !e.isCorrect && e.idx <= grammarIdx + 4)
    .sort((a, b) => a.idx - b.idx);
  const wrongPoints = unique(
    missed.filter((e) => e.userResponse !== "PASSED").map((e) => e.point),
  );
  const passedPoints = unique(
    missed.filter((e) => e.userResponse === "PASSED").map((e) => e.point),
  ).filter((p) => !wrongPoints.includes(p));
  const goodPoints = unique(
    mainLog
      .filter((e) => e.isCorrect && e.idx === grammarIdx)
      .map((e) => e.point),
  ).filter((p) => !wrongPoints.includes(p) && !passedPoints.includes(p));

  // ==================== TECHNICAL DETAILS ====================
  const path = unique(mainLog.map((e) => e.subLevel));
  const times = REPORT_LADDER.map((rung) => ({
    rung,
    list: grammarLog
      .filter((e) => e.isCorrect && e.subLevel === rung)
      .map((e) => e.seconds),
  })).filter((t) => t.list.length);
  const last = grammarLog[grammarLog.length - 1];
  const minutes =
    dossier.testStartedAt && last
      ? Math.max(1, Math.round((last.timestamp - dossier.testStartedAt) / 60000))
      : 0;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const technical = [
    `Listening scores: ${listeningScores.map((s) => `${s.level}: ${s.right} out of ${s.total}`).join(", ")}. A level ends as soon as the result is certain, so students do not always answer all 8 questions.`,
    `Path through the grammar test: ${path.join(", ")}.`,
  ];
  if (mainLog.length < grammarLog.length)
    technical.push(
      "The last five grammar questions were easier. They were used only to measure effort.",
    );
  technical.push(
    `Questions answered: ${listeningLog.length + grammarLog.length}.` +
      (minutes ? ` Total time: ${plural(minutes, "minute")}.` : ""),
  );
  if (times.length)
    technical.push(
      `Average time for a correct grammar answer: ${times.map((t) => `${t.rung}: ${plural(Math.max(1, Math.round(average(t.list))), "second")}`).join(", ")}.`,
    );

  return {
    listeningLevel,
    grammarLevel,
    listeningText: REPORT_TEXT.listeningLevel[listeningLevel],
    grammarText: REPORT_TEXT.grammarLevel[bandOf(grammarLevel)],
    suggestedClass,
    classReason,
    clarity,
    nextStep: nextStep.join(" "),
    goodPoints,
    wrongPoints,
    passedPoints,
    allCorrect: grammarLog.length > 0 && grammarLog.every((e) => e.isCorrect),
    listeningEffort: effort(listeningDots, REPORT_TEXT.listeningEffort),
    grammarEffort: effort(grammarDots, REPORT_TEXT.grammarEffort),
    replays,
    style,
    technical,
  };
};
