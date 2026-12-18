export function renderRetentionCards() {
  return `<section class="retention-grid" aria-label="Daily cricket question and selection debate">
    <article class="feature" id="daily-question" aria-labelledby="daily-question-title" tabindex="-1">
      <header class="feature-header"><div><p class="eyebrow">MYSTERY CRICKETER</p><h2 id="daily-question-title">Today’s cricket question</h2></div></header>
      <div id="daily-question-content"><p role="status">Loading today’s question…</p></div>
    </article>
    <article class="feature debate" id="debate">
      <header class="feature-header"><div><p class="eyebrow">COMMUNITY PICKS</p><h2>The selection debate</h2></div></header>
      <div id="debate-content"><p role="status">Loading today’s debate…</p></div>
      <p class="vote-note muted">One community vote per person each day.</p>
    </article>
  </section>`;
}
