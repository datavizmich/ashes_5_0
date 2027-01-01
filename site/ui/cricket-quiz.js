import { renderQuestionContent } from "../shared/question-markup.js";
import { loadOrCreateDailyParticipantId } from "../shared/participant.js";
import { initDailyQuestion } from "./daily-question.js";

const nav = document.querySelector("[data-site-nav]");
const toggle = nav?.querySelector("[data-nav-toggle]");
function setMenu(open) {
  nav.dataset.open = String(open);
  toggle.setAttribute("aria-expanded", String(open));
}
toggle?.addEventListener("click", () => setMenu(nav.dataset.open !== "true"));
nav?.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.dataset.open === "true") {
    setMenu(false);
    toggle.focus();
  }
});

const root = document.querySelector(".quiz-page");
if (root.querySelector("#daily-question")) {
  initDailyQuestion({ root, participantId: loadOrCreateDailyParticipantId() });
}

const recordKey = "ashes50.historical-cricket-quiz.v1";
let record = {};
try { record = JSON.parse(localStorage.getItem(recordKey)) ?? {}; } catch {}
const recordLabel = root.querySelector("[data-archive-record]");

function renderRecord() {
  if (!recordLabel) return;
  const guesses = Object.values(record).filter(entry => typeof entry?.correct === "boolean");
  recordLabel.hidden = !guesses.length;
  recordLabel.textContent = `Your archive record · ${guesses.filter(entry => entry.correct).length} of ${guesses.length} correct`;
}
renderRecord();

root.querySelectorAll("[data-archive-question]").forEach(card => {
  const content = card.querySelector("[data-archive-content]");
  const id = card.dataset.archiveQuestion;
  let loading = false;
  let revealed = false;
  const choices = [...content.querySelectorAll("[data-choice]")];
  choices.forEach(button => { button.disabled = false; });

  async function reveal(choice, restored = false) {
    if (loading || revealed) return;
    loading = true;
    const note = content.querySelector("[role=status]") ?? document.createElement("p");
    note.setAttribute("role", "status");
    note.textContent = "Checking your answer…";
    content.append(note);
    choices.forEach(button => { button.disabled = true; });
    try {
      const response = await fetch("/api/cricket-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, choice }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("Answer unavailable");
      const { question, answer } = await response.json();
      content.innerHTML = renderQuestionContent(question, answer);
      revealed = true;
      record[id] = { choice: answer.choice, correct: answer.choice === question.correct };
      try { localStorage.setItem(recordKey, JSON.stringify(record)); } catch {}
      renderRecord();
      if (!restored && card.open) content.querySelector(".feedback")?.focus({ preventScroll: true });
    } catch {
      note.textContent = "Could not load the answer. Please try again.";
      choices.forEach(button => { button.disabled = false; });
      if (!restored && card.open) choices[choice]?.focus({ preventScroll: true });
    } finally {
      loading = false;
    }
  }

  card.addEventListener("toggle", () => {
    const saved = record[id]?.choice;
    if (card.open && Number.isInteger(saved) && choices[saved]) void reveal(saved, true);
  });
  choices.forEach((button, choice) => button.addEventListener("click", () => void reveal(choice)));
});
