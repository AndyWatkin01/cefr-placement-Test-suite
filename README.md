# CEFR Adaptive English Placement Suite (Beta)

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-blue?style=for-the-badge&logo=github)](https://andywatkin01.github.io/cefr-placement-Test-suite/)

## 🌟 For Teachers & Students: Why use this app?

**What is it?** An English level test that goes beyond "right or wrong" answers. It adjusts the difficulty as the student answers, and it looks at how easily they reach each level.

**How it works:**

1. **A quick sound check:** Four very short recordings check the audio and measure the student's normal response speed.
2. **A listening head-start:** A listening test finds the student's general level.
3. **A tailored grammar test:** The grammar test starts just below that level and climbs from there.
4. **The "Soft Landing":** If the grammar test starts too hard, the app drops to an easier level until it finds one the student can pass.

**The benefit:**

* **For students:** You answer questions close to your own level, not a long list that is far too easy or far too difficult.
* **For teachers:** You get a two-page report with a suggested class, the grammar to review and how much effort the student needed. It helps you see whether a student is ready to move up or whether their knowledge is still a bit "shaky".

There are two versions: **Adult / Professional** and **Young Learners**.

---

## 🧠 For Pedagogical Experts: Cognitive Load & Adaptive Logic

The suite is designed to find a student's level with as few questions as possible, and to avoid placing students in a class that is too difficult for them.

### Listening

* The test starts at B2 and moves up or down.
* A level is passed with **6 out of 8** correct, or with **4 out of 4** on the first recording, in which case the second is skipped.
* A level ends after the third wrong answer.

### The Handshake & Anchor Levels

The grammar test starts **one sub-level below** the listening result (for example, B2 listening starts at B1.2+). Students with A1 or Below A1 listening start at A1-.

If a student fails the starting point, **Iterative Dropping** moves them to the next lower Anchor Level (e.g., B2.1 → B1.1) until they pass one. The result is the **highest sub-level passed**, or Below A1 if none is passed.

### Question Design

The grammar questions follow the order in which English is usually taught. Each question is written to have only one correct answer, and the options are shuffled every time.

### Cognitive Load Analysis

The report compares each student with themselves, not with other students:

* **Effort (1 to 5 dots):** Compares the student's speed at their final level with their speed on easier tasks. It shows who is accurate but not yet **automatic**.
* **Replays:** Shows how often the student listened again.
* **Answering style:** Shows whether the student was quick, careful or balanced, and whether they slowed down towards the end.

Speed never changes the level a student is given.

### The Report

One report serves both the student and the teacher, and prints on two A4 pages:

* **Page 1:** Both levels in plain language, then a suggested class (the lower of the two levels), how clear the result is, the next step, what went well and grammar to review.
* **Page 2:** How the student worked, what to check in class and technical details.

---

## 💻 For Developers: Technical Architecture & LLR Engine

### Main Files

| File | Purpose |
| --- | --- |
| `index.html`, `app.js` | Sound check and listening test |
| `grammar.html`, `grammar.js` | Adaptive grammar test |
| `report.html`, `diagnostic-engine.js` | Report and cognitive load analysis |
| `styles.css` | Layout, colors and buttons |
| `data/questions.json` | Listening questions |
| `data/questions_uoe.json` | Grammar questions (240: 24 sub-levels × 5 questions × 2 versions). Each has a `point`, the grammar label shown in the report |
| `data/baseline.json` | Sound check questions |

`data/scoring_rules.json` records the listening pass mark for reference. The app does not read it: the pass mark is set by `LISTENING_PASS_MARK` in `app.js`.

### Scoring (LLR)

`grammar.js` uses a **Log-Likelihood Ratio (LLR)** for each five-question sub-level:

* **Weighting:** A correct answer adds `0.47`. A wrong answer or "Pass" subtracts `0.91`.
* **Pass:** The total reaches `+1.5`, or is above zero after five questions.
* **Fail:** The total reaches `-1.5`, or is below zero after five questions.

In practice, this is the same as **4 out of 5 to pass**.

The test ends at the first fail after a pass, when a student climbs back to a sub-level they have already failed, or at either end of the scale. If there are no correct answers at easier levels, five easier questions are added to measure effort. They are marked `isSpeedCheck` and do not affect the level.

### Layout & PDF Generation

* **On screen:** The report uses a fixed-sidebar `100vh` flexbox layout.
* **In print (`@media print`):** The layout switches to `display: block`, and `.rp-page-2` always starts a new A4 page.
* **Wording:** All the text the report chooses from is in `REPORT_TEXT` in `diagnostic-engine.js`.

### Data Persistence

A single `placement_dossier` object in `localStorage` passes results from one stage to the next. Nothing is sent to a server. The object is deleted when the user clicks **End Session** on the report. Closing the browser without doing this leaves the results on the device.

---

## 🧪 Current Status

This is a **beta** version. The scoring rules have been checked with simulated students, but the suite has not yet been tested with a large group of real students. Please use the results together with a teacher's judgment.

## 📄 License

Code: MIT. Content, including questions and documents: CC BY-NC 4.0. See `LICENSE` and `CONTENT-LICENSE.md`.

