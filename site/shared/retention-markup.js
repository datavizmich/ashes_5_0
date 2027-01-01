import { renderQuestionContent } from "./question-markup.js";

export function renderRetentionCards() {
  return `<section class="retention-grid" aria-label="Daily cricket question and selection debate">
    ${renderDailyQuestionCard()}
    <article class="feature debate" id="debate">
      <header class="feature-header"><div><p class="eyebrow">COMMUNITY PICKS</p><h2>The selection debate</h2></div></header>
      <div id="debate-content"><p role="status">Loading today’s debate…</p></div>
      <p class="vote-note muted">One community vote per person each day.</p>
    </article>
  </section>`;
}

export function renderDailyQuestionCard(question) {
  return `    <article class="feature" id="daily-question" aria-labelledby="daily-question-title" tabindex="-1">
      <header class="feature-header"><div><p class="eyebrow">MYSTERY CRICKETER</p><h2 id="daily-question-title">Today’s cricket question</h2></div></header>
      <div id="daily-question-content">${question ? renderQuestionContent(question, null, { pending: true }) : '<p role="status">Loading today’s question…</p>'}</div>
      <nav class="quiz-card-links" aria-label="Cricket quiz">
        ${question ? "" : '<a href="/cricket-quiz">Cricket Quiz</a>'}
        <a href="/cricket-quiz/archive">Explore past questions</a>
      </nav>
    </article>`;
}
