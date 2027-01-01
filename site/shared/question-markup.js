export const escapeQuestionHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export function renderQuestionContent(question, answer = null, { saving = false, error = "", pending = false } = {}) {
  const esc = escapeQuestionHtml;
  const voteBar = percent => `<span class="vote-bar" aria-hidden="true"><span style="width:${percent}%"></span></span>`;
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
    const percent = answer?.percentages?.[index];
    return `<button class="${classes.join(" ")}" type="button" data-choice="${index}" ${isRevealed || saving || pending ? "disabled" : ""}>
      <span class="letter">${isCorrect ? "✓" : String.fromCharCode(65 + index)}</span>
      <span class="choice-content">
        <span class="choice-summary"><span>${esc(option)}</span>${Number.isInteger(percent) ? `<strong>${percent}%</strong>` : ""}</span>
        ${Number.isInteger(percent) ? voteBar(percent) : ""}
      </span>
    </button>`;
  });
  const feedback = isRevealed
    ? `<div class="feedback" role="status" tabindex="-1">
      <strong>${answer.choice === question.correct ? "Correct!" : "Answer"} · ${esc(correctAnswer)}</strong>
      ${esc(question.detail)} ${question.url ? `<a href="${esc(question.url)}" target="_blank" rel="noopener">Read the source</a>` : ""}
    </div>`
    : "";
  const status = isRevealed && Number.isInteger(answer.total)
    ? `<p class="muted question-votes">${answer.total} community ${answer.total === 1 ? "answer" : "answers"} today</p>`
    : error || saving
      ? `<p class="muted question-votes" role="status">${esc(error || "Saving your guess…")}</p>`
      : "";
  return `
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
}
