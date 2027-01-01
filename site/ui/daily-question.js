import { utcToday, LEGACY_ARCHIVE_KEY, QUESTION_ANSWER_KEY, readQuestionAnswer } from "../shared/retention.js";
import { renderQuestionContent } from "../shared/question-markup.js";

export function initDailyQuestion({ root, participantId, track = () => {} }) {
  const card = root?.querySelector("#daily-question");
  const questionContent = card?.querySelector("#daily-question-content");
  if (!questionContent) return;
  let storage;
  try { storage = window.localStorage; } catch {}
  let browserDate = utcToday();
  let dailyQuestion = null, questionRequest = 0, questionSaving = false, questionError = "";
  let questionVisible = false, lastQuestionSeen = "";

  function trackQuestionSeen() {
    if (!questionVisible || !dailyQuestion || lastQuestionSeen === dailyQuestion.date) return;
    lastQuestionSeen = dailyQuestion.date;
    track("cricket_archive_seen", {question_id: dailyQuestion.question.id});
  }

  async function readQuestion(response) {
    if (!response.ok) throw new Error("Question unavailable");
    const payload = await response.json();
    const { question, answer } = payload;
    if (!Array.isArray(question?.options) || (answer !== null && (
      !Number.isInteger(answer?.choice) || answer.choice < 0 || answer.choice >= question.options.length
      || !Number.isInteger(answer.total) || answer.total < 1
      || !Array.isArray(answer.percentages) || answer.percentages.length !== question.options.length
      || !answer.percentages.every(percent => Number.isInteger(percent) && percent >= 0 && percent <= 100)
    ))) throw new Error("Invalid question response");
    return payload;
  }

  async function loadQuestion() {
    const request = ++questionRequest;
    dailyQuestion = null;
    questionSaving = false;
    questionError = "";
    questionContent.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`/api/daily-question?participantId=${encodeURIComponent(participantId)}`, {
        cache: "no-store", signal: AbortSignal.timeout(12000),
      });
      const payload = await readQuestion(response);
      if (request !== questionRequest) return;
      dailyQuestion = payload;
      questionContent.removeAttribute("aria-busy");
      trackQuestionSeen();
      renderQuestion();
      const restored = !payload.answer && readQuestionAnswer(storage, payload.question.id, payload.date);
      if (restored) void guess(restored.choice, true);
    } catch {
      if (request !== questionRequest) return;
      dailyQuestion = null;
      questionContent.removeAttribute("aria-busy");
      questionContent.innerHTML = '<p role="status">Today’s question is temporarily unavailable.</p><button class="text-btn" type="button">Retry</button>';
      questionContent.querySelector("button").onclick = loadQuestion;
    }
  }

  function renderQuestion() {
    const { question, answer } = dailyQuestion;
    questionContent.innerHTML = renderQuestionContent(question, answer, {
      saving: questionSaving, error: questionError,
    });
    questionContent.querySelectorAll("[data-choice]").forEach(button => {
      button.onclick = () => guess(Number(button.dataset.choice));
    });
  }

  async function guess(choice, restoring = false) {
    if (rollover() || !dailyQuestion || dailyQuestion.answer || questionSaving) return;
    const { date: questionDate, question } = dailyQuestion;
    const request = ++questionRequest;
    questionSaving = true;
    questionError = "";
    renderQuestion();
    try {
      const response = await fetch("/api/daily-question", {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: questionDate, questionId: question.id, participantId, choice }),
      });
      if (request !== questionRequest || rollover()) return;
      if (response.status === 409) {
        void loadQuestion();
        return;
      }
      const payload = await readQuestion(response);
      if (request !== questionRequest) return;
      if (!payload.answer || payload.date !== questionDate || payload.question.id !== question.id) {
        throw new Error("Invalid saved guess");
      }
      dailyQuestion = payload;
      const savedChoice = payload.answer.choice;
      try { storage.setItem(QUESTION_ANSWER_KEY, JSON.stringify({ id: question.id, date: questionDate, choice: savedChoice })); } catch {}
      if (!restoring) track("cricket_question_answered", {
        question_id: question.id,
        mode: "daily",
        action: "choice",
        choice: savedChoice,
        correct: savedChoice === payload.question.correct,
      });
    } catch {
      if (request === questionRequest) questionError = "Could not save your guess. Please try again.";
    } finally {
      if (request === questionRequest) {
        questionSaving = false;
        renderQuestion();
        if (!restoring) questionContent.querySelector(dailyQuestion.answer ? ".feedback" : `[data-choice="${choice}"]`)?.focus({preventScroll: true});
      }
    }
  }

  function rollover() {
    const today = utcToday();
    if (browserDate === today) return false;
    browserDate = today;
    void loadQuestion();
    return true;
  }

  window.addEventListener("focus", rollover);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") rollover(); });
  window.addEventListener("storage", event => {
    if (!questionSaving && (event.key === QUESTION_ANSWER_KEY || event.key === LEGACY_ARCHIVE_KEY)) void loadQuestion();
  });
  setInterval(() => { if (document.visibilityState === "visible") rollover(); }, 30000);
  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver(([entry]) => {
      questionVisible = entry.isIntersecting;
      trackQuestionSeen();
    }, { threshold: 0.25 });
    observer.observe(card);
  }
  void loadQuestion();
}
