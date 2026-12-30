import { utcToday, debateForDate, LEGACY_ARCHIVE_KEY, QUESTION_ANSWER_KEY, readQuestionAnswer } from "../shared/retention.js";

export function initRetention({root, participantId, track = () => {}}) {
  if (!root?.querySelector(".retention-grid")) return;
  const el = id => root.querySelector(`#${id}`);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const voteBar = percent => `<span class="vote-bar" aria-hidden="true"><span style="width:${percent}%"></span></span>`;
  const questionContent = el("daily-question-content");
  let storage;
  try { storage = window.localStorage; } catch {}
  let browserDate = utcToday();
  let date = browserDate;
  let snapshot = null, loading = false, error = "", requestId = 0;
  let dailyQuestion = null, questionRequest = 0, questionSaving = false, questionError = "";
  let questionVisible = false, lastQuestionSeen = "";
  const dailyDebate = () => debateForDate(date);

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
    questionContent.innerHTML = '<p role="status">Loading today’s question…</p>';
    try {
      const response = await fetch(`/api/daily-question?participantId=${encodeURIComponent(participantId)}`, {
        cache: "no-store", signal: AbortSignal.timeout(12000),
      });
      const payload = await readQuestion(response);
      if (request !== questionRequest) return;
      dailyQuestion = payload;
      trackQuestionSeen();
      renderQuestion();
      const restored = !payload.answer && readQuestionAnswer(storage, payload.question.id, payload.date);
      if (restored) void guess(restored.choice, true);
    } catch {
      if (request !== questionRequest) return;
      dailyQuestion = null;
      questionContent.innerHTML = '<p role="status">Today’s question is temporarily unavailable.</p><button class="text-btn" type="button">Retry</button>';
      questionContent.querySelector("button").onclick = loadQuestion;
    }
  }

  function renderQuestion() {
    const { question, answer } = dailyQuestion;
    const isRevealed = answer !== null;
    const correctAnswer = question.options[question.correct];
    const stat = question.stat && question.stat.length <= 8 ? question.stat : "✓";
    const choices = question.options.map((option, index) => {
      const isCorrect = isRevealed && index === question.correct;
      const isPicked = isRevealed && answer.choice === index;
      const classes = ["choice"];
      if (isCorrect) classes.push("correct");
      if (isPicked) classes.push("picked");
      if (isPicked && !isCorrect) classes.push("incorrect");
      const percent = answer?.percentages[index];
      return `<button class="${classes.join(" ")}" type="button" data-choice="${index}" ${isRevealed || questionSaving ? "disabled" : ""}>
        <span class="letter">${isCorrect ? "✓" : String.fromCharCode(65 + index)}</span>
        <span class="choice-content">
          <span class="choice-summary"><span>${esc(option)}</span>${isRevealed ? `<strong>${percent}%</strong>` : ""}</span>
          ${isRevealed ? voteBar(percent) : ""}
        </span>
      </button>`;
    });
    const feedback = isRevealed
      ? `<div class="feedback" role="status" tabindex="-1">
        <strong>${answer.choice === question.correct ? "Correct!" : "Answer"} · ${esc(correctAnswer)}</strong>
        ${esc(question.detail)} <a href="${esc(question.url)}" target="_blank" rel="noopener">Read the source</a>
      </div>`
      : "";
    const status = isRevealed
      ? `<p class="muted question-votes">${answer.total} community ${answer.total === 1 ? "answer" : "answers"} today</p>`
      : questionError || questionSaving
        ? `<p class="muted question-votes" role="status">${esc(questionError || "Saving your guess…")}</p>`
        : "";
    questionContent.innerHTML = `
      <div class="mystery-panel">
        <div class="mystery-icon" aria-hidden="true"><div>
          <div class="q ${isRevealed && stat.length > 4 ? "long-stat" : ""}">${isRevealed ? esc(stat) : "?"}</div>
          <div class="mini">${isRevealed ? "REVEALED" : "QUESTION"}</div>
        </div></div>
        <div>
          <div class="era">${esc(question.era)} · ${esc(question.difficulty.toUpperCase())}</div>
          <h3>${esc(isRevealed ? correctAnswer : question.title)}</h3>
          <p>${esc(question.clue)}</p>
        </div>
      </div>
      <div class="choice-list" role="group" aria-label="Cricket question options">${choices.join("")}</div>
      ${status}${feedback}`;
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

  function renderDebate() {
    const d = snapshot?.debate ?? dailyDebate();
    const selected = snapshot?.choice, hasVote = selected === 0 || selected === 1;
    el("debate-content").innerHTML = `<p class="debate-question">${esc(d.question)}</p>
      <div class="debate-grid">${d.choices.map((a, i) => `<article class="candidate ${selected === i ? "selected" : ""}">
        <div class="candidate-title"><span class="initial" aria-hidden="true">${esc(a.name.split(" ").slice(0,2).map(x => x[0]).join(""))}</span><div><h3>${esc(a.name)}</h3><p>${esc(a.country_role)}</p></div></div>
        <button data-vote="${i}" aria-pressed="${selected === i}" aria-label="${selected === i ? "Your pick: " : "Pick "}${esc(a.name)}" ${loading || !snapshot ? "disabled" : ""}>${selected === i ? "✓ Your pick" : hasVote ? "Change pick" : "Pick player"}</button>
        ${hasVote ? `<div class="candidate-results"><div class="votestats"><span>Community picks</span><strong>${snapshot.percentages[i]}%</strong></div>${voteBar(snapshot.percentages[i])}</div>` : ""}
      </article>`).join("")}</div>
      <p role="status">${error ? esc(error) : loading ? (snapshot ? "Saving your pick…" : "Loading today’s debate…") : hasVote ? `${snapshot.total} community ${snapshot.total === 1 ? "vote" : "votes"} today` : "Choose a player to see today’s community votes."}</p>
      ${error ? '<button class="text-btn" id="debate-retry">Refresh debate</button>' : ""}`;
    el("debate-content").querySelectorAll("[data-vote]").forEach(button => button.onclick = () => vote(Number(button.dataset.vote)));
    el("debate-retry")?.addEventListener("click", () => loadDebate());
  }

  async function loadDebate(choice) {
    if (loading) return;
    const currentRequest = ++requestId;
    const previous = snapshot?.choice;
    loading = true; error = "";
    if (choice === undefined) {
      el("debate-content").setAttribute("aria-busy", "true");
    }
    renderDebate();
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error("Voting took too long. Refresh to check whether your pick was saved.")); }, 12000);
      });
      const response = await Promise.race([fetch(choice === undefined ? `/api/selection-debate?participantId=${encodeURIComponent(participantId)}` : "/api/selection-debate", {
        method: choice === undefined ? "GET" : "POST", cache: "no-store", signal: controller.signal,
        ...(choice === undefined ? {} : {headers: {"Content-Type": "application/json"}, body: JSON.stringify({date, debateId: dailyDebate().id, participantId, choice})}),
      }), timeout]);
      const body = await response.json();
      if (!response.ok || !body?.ok) throw new Error(body?.error ?? "Could not load community votes.");
      if (!body.debate?.choices || body.debate.choices.length !== 2 || body.debate.id !== debateForDate(body.date).id || ![null, 0, 1].includes(body.choice)
        || body.choice !== null && (!Array.isArray(body.percentages) || body.percentages.length !== 2 || !body.percentages.every(n => Number.isFinite(n) && n >= 0 && n <= 100) || !Number.isInteger(body.total) || body.total < 0)) {
        throw new Error("Could not read community votes. Please refresh the debate.");
      }
      if (currentRequest !== requestId) return;
      date = body.date;
      snapshot = body;
      if (choice !== undefined && previous !== body.choice) track(previous === 0 || previous === 1 ? "selection_debate_changed" : "selection_debate_voted", {debate_id: body.debate.id, choice: body.choice});
    } catch (failure) {
      if (currentRequest !== requestId) return;
      error = failure.message === "Failed to fetch" ? "Community voting is temporarily unavailable. Please try again." : failure.message;
    } finally {
      clearTimeout(timer);
      if (currentRequest === requestId) {
        loading = false;
        el("debate-content").removeAttribute("aria-busy");
        renderDebate();
        if (choice !== undefined) el("debate-content").querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
      }
    }
  }
  function vote(choice) {
    if (rollover() || snapshot?.choice === choice || loading) return;
    void loadDebate(choice);
  }
  function rollover() {
    const today = utcToday();
    if (browserDate === today) return false;
    browserDate = today;
    date = today; snapshot = null; error = ""; loading = false; requestId++;
    void loadQuestion();
    void loadDebate();
    return true;
  }

  window.addEventListener("focus", () => {if (!rollover()) void loadDebate();});
  document.addEventListener("visibilitychange", () => {if (document.visibilityState === "visible") rollover();});
  window.addEventListener("storage", event => {
    if (!questionSaving && (event.key === QUESTION_ANSWER_KEY || event.key === LEGACY_ARCHIVE_KEY)) void loadQuestion();
  });
  setInterval(() => {if (document.visibilityState === "visible") rollover();}, 30000);
  if (typeof IntersectionObserver === "function") {
    const questionObserver = new IntersectionObserver(([entry]) => {
      questionVisible = entry.isIntersecting;
      trackQuestionSeen();
    }, {threshold: 0.25});
    questionObserver.observe(el("daily-question"));
    const debateObserver = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      track("selection_debate_seen", {debate_id: dailyDebate().id});
      debateObserver.disconnect();
    }, {threshold: 0.25});
    debateObserver.observe(el("debate"));
  }
  void loadQuestion();
  void loadDebate();
}
