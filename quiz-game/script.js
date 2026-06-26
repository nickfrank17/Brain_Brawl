// ========================
// SOUND ENGINE
// ========================
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  if (type === "correct") {
    oscillator.frequency.setValueAtTime(520, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(660, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + 0.4,
    );
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.4);
  } else if (type === "wrong") {
    oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(200, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + 0.4,
    );
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.4);
  } else if (type === "end") {
    const notes = [520, 620, 760];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.15);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioCtx.currentTime + i * 0.15 + 0.4,
      );
      osc.start(audioCtx.currentTime + i * 0.15);
      osc.stop(audioCtx.currentTime + i * 0.15 + 0.4);
    });
  }
}

// ========================
// QUESTIONS BANK
// ========================
let questions = [];

function decodeHTML(html) {
  const txt = document.createElement("textarea");
  txt.innerHTML = html;
  return txt.value;
}

async function fetchQuestions(category, difficulty) {
  const amount = 10;
  const diff =
    difficulty === "easy"
      ? "easy"
      : difficulty === "medium"
        ? "medium"
        : "hard";
  const url = `https://opentdb.com/api.php?amount=${amount}&category=${category}&difficulty=${diff}&type=multiple`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    questions = data.results.map((q) => {
      const answers = [...q.incorrect_answers, q.correct_answer]
        .map(decodeHTML)
        .sort(() => Math.random() - 0.5);

      return {
        question: decodeHTML(q.question),
        answers,
        correct: answers.indexOf(decodeHTML(q.correct_answer)),
      };
    });

    return true;
  } catch (err) {
    alert("Failed to load questions. Check your internet and try again.");
    return false;
  }
}

// ========================
// GAME STATE
// ========================
let currentQuestion = 0;
let score = 0;
let timer;
let timeLeft = 15;
let playerName = "";
let difficulty = "easy";
let userAnswers = []; // Store user's answers for review
let streak = 0; // Track the current streak of correct answers

// ========================
// THEME TOGGLE
// ========================
const themeToggle = document.getElementById("theme-toggle");
const savedTheme = localStorage.getItem("quizTheme");

if (savedTheme === "light") {
  document.body.classList.add("light");
  themeToggle.textContent = "🌙 Dark Mode";
}

themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light");
  const isLight = document.body.classList.contains("light");
  themeToggle.textContent = isLight ? "🌙 Dark Mode" : "☀️ Light Mode";
  localStorage.setItem("quizTheme", isLight ? "light" : "dark");
});

const diffSettings = {
  easy: { time: 20 },
  medium: { time: 15 },
  hard: { time: 8 },
};

// ========================
// SCREEN ELEMENTS
// ========================
const startScreen = document.getElementById("start-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");

const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const nameInput = document.getElementById("player-name");

const questionText = document.getElementById("question-text");
const questionNum = document.getElementById("question-number");
const answersDiv = document.getElementById("answers");
const scoreDisplay = document.getElementById("score-display");
const timeLeftSpan = document.getElementById("time-left");
const finalScore = document.getElementById("final-score");
const leaderboard = document.getElementById("leaderboard");

const diffButtons = document.querySelectorAll(".diff-btn");

diffButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    diffButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    difficulty = btn.dataset.level;
  });
});

// ========================
// START GAME
// ========================
startBtn.addEventListener("click", async () => {
  playerName = nameInput.value.trim();
  if (!playerName) {
    alert("Please enter your name!");
    return;
  }

  const category = document.getElementById("category-select").value;

  startBtn.textContent = "Loading...";
  startBtn.disabled = true;

  const loaded = await fetchQuestions(category, difficulty);

  startBtn.textContent = "Start Quiz";
  startBtn.disabled = false;

  if (!loaded) return;

  currentQuestion = 0;
  score = 0;
  userAnswers = []; // Reset user answers for new game
  streak = 0; // Reset streak for new game
  startScreen.classList.add("hidden");
  quizScreen.classList.remove("hidden");
  loadQuestion();
});

// ========================
// LOAD QUESTION
// ========================
function loadQuestion() {
  clearInterval(timer);
  timeLeft = diffSettings[difficulty].time;

  const q = questions[currentQuestion];
  questionNum.textContent = `Question ${currentQuestion + 1} of ${questions.length}`;
  const progress = (currentQuestion / questions.length) * 100;
  document.getElementById("progress-bar").style.width = progress + "%";
  questionText.textContent = q.question;
  scoreDisplay.textContent = `Score: ${score}`;
  updateStreak();

  // Clear old answers
  answersDiv.innerHTML = "";

  // Create answer buttons
  q.answers.forEach((answer, index) => {
    const btn = document.createElement("button");
    btn.textContent = answer;
    btn.addEventListener("click", () => selectAnswer(index));
    answersDiv.appendChild(btn);
  });

  startTimer();
}

// ========================
// TIMER
// ========================
function startTimer() {
  timer = setInterval(() => {
    timeLeft--;
    timeLeftSpan.textContent = timeLeft;

    if (timeLeft <= 5) {
      timeLeftSpan.style.color = "orange";
      timeLeftSpan.style.fontSize = "1.4rem";
    } else {
      timeLeftSpan.style.color = "#e94560";
      timeLeftSpan.style.fontSize = "1rem";
    }
  }, 1000);
}

// ========================
// SELECT ANSWER
// ========================
function selectAnswer(index) {
  clearInterval(timer);
  const buttons = answersDiv.querySelectorAll("button");

  // Disable all buttons
  buttons.forEach((btn) => (btn.disabled = true));

  if (index === questions[currentQuestion].correct) {
    buttons[index].style.background = "#27ae60";
    buttons[index].classList.add("correct-animation");
    playSound("correct");
    streak++;

    // Bonus points for streaks
    let bonus = 0;
    if (streak === 3) bonus = 1;
    else if (streak === 5) bonus = 2;
    else if (streak >= 7) bonus = 3;

    score += 1 + bonus;

    if (bonus > 0) {
      scoreDisplay.textContent = `Score: ${score} (+${bonus} bonus! 🎉)`;
    }

    userAnswers.push({
      questionIndex: currentQuestion,
      chosen: index,
      correct: true,
    });
  } else {
    buttons[index].style.background = "#e74c3c";
    buttons[index].classList.add("wrong-animation");
    playSound("wrong");
    highlightCorrect();
    streak = 0;
    userAnswers.push({
      questionIndex: currentQuestion,
      chosen: index,
      correct: false,
    });
  }

  updateStreak();

  setTimeout(nextQuestion, 1000);
}

// ========================
// HIGHLIGHT CORRECT ANSWER
// ========================
function highlightCorrect() {
  const buttons = answersDiv.querySelectorAll("button");
  buttons[questions[currentQuestion].correct].style.background = "#27ae60";
}

// ========================
// NEXT QUESTION
// ========================
function nextQuestion() {
  currentQuestion++;
  timeLeftSpan.style.color = "#e94560"; // reset timer color

  if (userAnswers.length < currentQuestion) {
    userAnswers.push({
      questionIndex: currentQuestion - 1,
      chosen: null,
      correct: false,
    });
  }

  if (currentQuestion < questions.length) {
    loadQuestion();
  } else {
    endGame();
  }
}

// ========================
// END GAME
// ========================
function endGame() {
  clearInterval(timer);
  quizScreen.classList.add("hidden");
  resultScreen.classList.remove("hidden");

  const maxScore = questions.length + 12; // accounts for max bonus points
  finalScore.textContent = `${playerName}, you scored ${score} points!`;
  playSound("end");

  // Grade
  const percent = (score / questions.length) * 100;
  const gradeEl = document.getElementById("grade");
  const summaryEl = document.getElementById("summary");

  if (percent === 100) {
    gradeEl.textContent = "🏆 Perfect!";
    summaryEl.textContent = "Flawless victory! You got every question right!";
  } else if (percent >= 80) {
    gradeEl.textContent = "🥇 Excellent!";
    summaryEl.textContent = "Great job! You really know your stuff.";
  } else if (percent >= 60) {
    gradeEl.textContent = "🥈 Good!";
    summaryEl.textContent =
      "Solid performance! A little more practice and you'll ace it.";
  } else if (percent >= 40) {
    gradeEl.textContent = "🥉 Fair";
    summaryEl.textContent = "Not bad! Keep studying and you'll improve.";
  } else {
    gradeEl.textContent = "💪 Keep Practicing!";
    summaryEl.textContent = "Don't give up! Every attempt makes you better.";
  }

  // Build review list
  const reviewList = document.getElementById("review-list");
  reviewList.innerHTML = "";

  userAnswers.forEach((entry, i) => {
    const q = questions[entry.questionIndex];
    const li = document.createElement("li");
    li.classList.add(
      "review-item",
      entry.correct ? "correct-item" : "wrong-item",
    );

    const chosenText =
      entry.chosen !== null ? q.answers[entry.chosen] : "⏱ Time ran out";
    const correctText = q.answers[q.correct];

    li.innerHTML = `
      <strong>Q${i + 1}: ${q.question}</strong><br>
      <span class="your-answer">Your answer: ${chosenText}</span><br>
      <span class="right-answer">Correct answer: ${correctText}</span>
    `;
    reviewList.appendChild(li);
  });

  // Toggle review section
  const reviewBtn = document.getElementById("review-btn");
  const reviewSection = document.getElementById("review-section");
  reviewBtn.onclick = () => {
    reviewSection.classList.toggle("hidden");
    reviewBtn.textContent = reviewSection.classList.contains("hidden")
      ? "📋 Review Answers"
      : "🙈 Hide Review";
  };

  saveScore(playerName, score, difficulty);
  displayLeaderboard();
}

// ========================
// SAVE SCORE (localStorage)
// ========================
function saveScore(name, score, difficulty) {
  let scores = JSON.parse(localStorage.getItem("quizScores")) || [];
  scores.push({ name, score, difficulty });
  scores.sort((a, b) => b.score - a.score);
  scores = scores.slice(0, 5);
  localStorage.setItem("quizScores", JSON.stringify(scores));
}

// ========================
// STREAK DISPLAY
// ========================
function updateStreak() {
  const streakEl = document.getElementById("streak-display");

  if (streak === 0) {
    streakEl.textContent = "";
    return;
  }

  let flames = "";
  if (streak >= 7) flames = "🔥🔥🔥 UNSTOPPABLE!";
  else if (streak >= 5) flames = "🔥🔥 On Fire!";
  else if (streak >= 3) flames = "🔥 On a streak!";
  else flames = `✅ ${streak} in a row`;

  streakEl.textContent = flames;
  streakEl.classList.remove("streak-pop");
  void streakEl.offsetWidth; // force reflow for animation restart
  streakEl.classList.add("streak-pop");
}

// ========================
// DISPLAY LEADERBOARD
// ========================
function displayLeaderboard() {
  const scores = JSON.parse(localStorage.getItem("quizScores")) || [];
  leaderboard.innerHTML = "";

  scores.forEach((entry, index) => {
    const li = document.createElement("li");
    const medal =
      index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : "🏅";
    li.textContent = `${medal} ${entry.name} — ${entry.score}/${questions.length} (${entry.difficulty})`;
    leaderboard.appendChild(li);
  });
}

// ========================
// RESTART GAME
// ========================
restartBtn.addEventListener("click", () => {
  resultScreen.classList.add("hidden");
  startScreen.classList.remove("hidden");
  nameInput.value = "";
});
