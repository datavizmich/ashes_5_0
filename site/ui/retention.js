import { utcToday, debateForDate, LEGACY_ARCHIVE_KEY, QUESTION_ANSWER_KEY, readQuestionAnswer } from "../shared/retention.js";

export function initRetention({root, participantId, track = () => {}}) {
  if (!root?.querySelector(".retention-grid")) return;
  const el = id => root.querySelector(`#${id}`);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const questionContent = el("daily-question-content");
  let storage;
  try { storage = window.localStorage; } catch {}
  let browserDate = utcToday();
  let date = browserDate;
  let snapshot = null, loading = false, error = "", requestId = 0;
  let dailyQuestion = null, answer = null, questionRequest = 0;
  let questionVisible = false, lastQuestionSeen = "";
  const dailyDebate = () => debateForDate(date);

  function trackQuestionSeen() {
    if (!questionVisible || !dailyQuestion || lastQuestionSeen === dailyQuestion.date) return;
    lastQuestionSeen = dailyQuestion.date;
    track("cricket_archive_seen", {question_id: dailyQuestion.question.id});
  }

  async function loadQuestion() {
    const request = ++questionRequest;
    dailyQuestion = null;
    questionContent.innerHTML = '<p role="status">Loading today’s question…</p>';
    try {
      const response = await fetch("/api/daily-question", {signal: AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error("Question unavailable");
      const payload = await response.json();
      if (request !== questionRequest) return;
      dailyQuestion = payload;
      restoreAnswer();
      trackQuestionSeen();
    } catch {
      if (request !== questionRequest) return;
      dailyQuestion = null;
      questionContent.innerHTML = '<p role="status">Today’s question is temporarily unavailable.</p><button class="text-btn" type="button">Retry</button>';
      questionContent.querySelector("button").onclick = loadQuestion;
    }
  }

  function restoreAnswer() {
    if (!dailyQuestion) return;
    answer = readQuestionAnswer(storage, dailyQuestion.question.id, dailyQuestion.date);
    renderQuestion();
  }

  function renderQuestion() {
    const { question } = dailyQuestion;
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
      return `<button class="${classes.join(" ")}" type="button" data-choice="${index}" ${isRevealed ? "disabled" : ""}>
        <span class="letter">${isCorrect ? "✓" : String.fromCharCode(65 + index)}</span><span>${esc(option)}</span>
      </button>`;
    });
    const feedback = isRevealed
      ? `<div class="feedback" role="status" tabindex="-1">
        <strong>${answer.choice === question.correct ? "Correct!" : "Answer"} · ${esc(correctAnswer)}</strong>
        ${esc(question.detail)} <a href="${esc(question.url)}" target="_blank" rel="noopener">Read the source</a>
      </div>`
      : '<button class="text-btn reveal-button" id="reveal-skip" type="button">Reveal without guessing</button>';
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
      ${feedback}`;
    questionContent.querySelectorAll("[data-choice]").forEach(button => {
      button.onclick = () => reveal(Number(button.dataset.choice));
    });
    el("reveal-skip")?.addEventListener("click", () => reveal(null));
  }

  function reveal(choice) {
    if (rollover() || !dailyQuestion || answer) return;
    const { date: questionDate, question } = dailyQuestion;
    answer = {id: question.id, date: questionDate, choice};
    try { storage.setItem(QUESTION_ANSWER_KEY, JSON.stringify(answer)); } catch {}
    track("cricket_question_answered", {
      question_id: question.id,
      mode: "daily",
      action: choice === null ? "reveal" : "choice",
      choice,
      correct: choice === question.correct,
    });
    renderQuestion();
    questionContent.querySelector(".feedback")?.focus({preventScroll: true});
  }

  function renderDebate() {
    const d = snapshot?.debate ?? dailyDebate();
    const selected = snapshot?.choice, hasVote = selected === 0 || selected === 1;
    el("debate-content").innerHTML = `<p class="debate-question">${esc(d.question)}</p>
      <div class="debate-grid">${d.choices.map((a, i) => `<article class="candidate ${selected === i ? "selected" : ""}">
        <div class="candidate-title"><span class="initial" aria-hidden="true">${esc(a.name.split(" ").slice(0,2).map(x => x[0]).join(""))}</span><div><h3>${esc(a.name)}</h3><p>${esc(a.country_role)}</p></div></div>
        <button data-vote="${i}" aria-pressed="${selected === i}" aria-label="${selected === i ? "Your pick: " : "Pick "}${esc(a.name)}" ${loading || !snapshot ? "disabled" : ""}>${selected === i ? "✓ Your pick" : hasVote ? "Change pick" : "Pick player"}</button>
        ${hasVote ? `<div class="candidate-results"><div class="votestats"><span>Community picks</span><strong>${snapshot.percentages[i]}%</strong></div><div class="vote-bar" aria-hidden="true"><div style="width:${snapshot.percentages[i]}%"></div></div></div>` : ""}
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
    if (event.key === QUESTION_ANSWER_KEY || event.key === LEGACY_ARCHIVE_KEY) restoreAnswer();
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
