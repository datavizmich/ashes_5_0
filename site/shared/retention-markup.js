export function renderRetentionCards() {
  return `<section class="retention-grid" aria-label="Cricket archive and selection debate">
    <article class="feature discovery" id="discovery">
      <header class="feature-header"><div><p class="eyebrow">THE CRICKET ARCHIVE</p><h2 id="discovery-title" tabindex="-1">Today's cricket question</h2></div></header>
      <div id="discover-content"><p>Loading today’s question…</p></div>
      <div class="archive-footer"><button class="text-btn" id="archive-toggle" aria-expanded="false" aria-controls="archive-list">Explore the archive</button><span id="archive-count" class="muted"></span></div>
    </article>
    <article class="feature debate" id="debate">
      <header class="feature-header"><div><p class="eyebrow">COMMUNITY PICKS</p><h2>The selection debate</h2></div></header>
      <div id="debate-content"><p role="status">Loading today’s debate…</p></div>
      <div class="debate-footer"><a href="/leaderboard">See Community Picks</a><span class="muted" id="vote-note">One community vote per person each day.</span></div>
    </article>
    <section class="feature archive-panel" id="archive-list" aria-labelledby="archive-heading" hidden>
      <header class="feature-header"><div><h2 id="archive-heading" tabindex="-1">Browse the archive</h2></div><button class="text-btn" id="archive-close">Close archive</button></header>
      <div class="archive-filters">
        <label>Competition<select id="archive-topic"><option value="all">All competitions</option><option value="ASHES">Ashes</option><option value="WORLD CUP">World Cup</option><option value="TEST CRICKET">Other Test cricket</option></select></label>
        <label>Difficulty<select id="archive-difficulty"><option value="all">All levels</option><option>Easy</option><option>Medium</option><option>Hard</option></select></label>
        <label>Status<select id="archive-status"><option value="all">All questions</option><option value="new">Not discovered</option><option value="seen">Discovered</option></select></label>
      </div>
      <div id="archive-results"></div>
      <div class="archive-pagination"><span class="muted" id="archive-range" role="status"></span><div><button class="secondary small" id="archive-prev">Previous</button><button class="secondary small" id="archive-next">Next</button></div></div>
    </section>
  </section>`;
}
