import { publishedQuestions } from "./cricket-archive.js";
import { questionForDate } from "./daily-question.js";
import { renderSpaPage, setElementHidden } from "./spa.js";
import { utcToday } from "../../site/shared/retention.js";
import { renderDailyQuestionCard } from "../../site/shared/retention-markup.js";
import { PUBLIC_PAGE_DEFS, canonicalUrlForPageKey } from "../../site/shared/public-pages.js";
import { escapeQuestionHtml as esc, renderQuestionContent } from "../../site/shared/question-markup.js";

const archivePath = "/cricket-quiz/archive";
const questionsPerPage = 6;
const dateLabel = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const formattedDate = date => dateLabel.format(new Date(`${date}T00:00:00Z`));

function renderArchive(search, today) {
  const published = publishedQuestions(today);
  const categories = [...new Set(published.map(entry => entry.category))].sort();
  const levels = ["Easy", "Medium", "Hard"].filter(level => published.some(({ question }) => question.difficulty === level));
  const category = categories.find(value => value === search.get("category")) ?? "";
  const difficulty = levels.find(value => value === search.get("difficulty")) ?? "";
  const query = (search.get("q") ?? "").trim().slice(0, 80);
  const matches = published.filter(entry => {
    const { question, date } = entry;
    const searchable = `${question.title} ${question.era} ${question.clue} ${date}`.toLowerCase();
    return (!category || entry.category === category) && (!difficulty || question.difficulty === difficulty)
      && query.toLowerCase().split(/\s+/).every(word => searchable.includes(word));
  });
  const pages = Math.max(1, Math.ceil(matches.length / questionsPerPage));
  const page = Math.min(pages, Math.max(1, Number.parseInt(search.get("page"), 10) || 1));
  const pageLink = number => {
    const params = new URLSearchParams(Object.entries({ q: query, category, difficulty, page: number === 1 ? "" : number }).filter(([, value]) => value));
    return params.size ? `${archivePath}?${params}` : archivePath;
  };
  const options = (values, selected) => values.map(value =>
    `<option${value === selected ? " selected" : ""}>${esc(value)}</option>`).join("");
  const cards = matches.slice((page - 1) * questionsPerPage, page * questionsPerPage).map(({ question, date, category: competition }) => `
    <article class="feature">
      <header class="feature-header">
        <div><p class="eyebrow"><time datetime="${date}">${formattedDate(date)}</time> · ${esc(competition)} · ${esc(question.difficulty)}</p>
        <h2>${esc(question.title)}</h2></div>
      </header>
      <p>${esc(question.clue)}</p>
      <details class="archive-question" data-archive-question="${esc(question.id)}">
        <summary>Play question</summary>
        <div data-archive-content>${renderQuestionContent(question, null, { pending: true })}</div>
      </details>
    </article>`).join("");
  return `
    <header class="quiz-header">
      <h1>Cricket Quiz Archive</h1>
      <p>Search past Mystery Cricketer questions from the Ashes, World Cup and cricket history.</p>
      <a href="/cricket-quiz">Play today’s cricket quiz</a>
    </header>
    <form class="panel archive-filters" method="get" action="${archivePath}">
      <label>Search questions <input type="search" name="q" value="${esc(query)}" maxlength="80"></label>
      ${categories.length ? `<label>Competition <select name="category"><option value="">All competitions</option>${options(categories, category)}</select></label>` : ""}
      ${levels.length ? `<label>Difficulty <select name="difficulty"><option value="">All levels</option>${options(levels, difficulty)}</select></label>` : ""}
      <button class="primary" type="submit">Search</button>
    </form>
    <div class="archive-count"><p>${matches.length} ${matches.length === 1 ? "question" : "questions"}</p><p data-archive-record hidden></p></div>
    <section class="retention-grid" aria-label="Published cricket questions">
      ${cards || '<p>No past questions match these filters.</p>'}
    </section>
    ${pages > 1 ? `<nav class="archive-pagination" aria-label="Archive pages">
      ${page > 1 ? `<a class="secondary button-link" href="${esc(pageLink(page - 1))}" rel="prev">Previous</a>` : ""}
      <span>Page ${page} of ${pages}</span>
      ${page < pages ? `<a class="secondary button-link" href="${esc(pageLink(page + 1))}" rel="next">Next</a>` : ""}
    </nav>` : ""}`;
}

export function renderQuizPage(context, archive = false) {
  const pageKey = archive ? "cricketQuizArchive" : "cricketQuiz";
  const page = PUBLIC_PAGE_DEFS[pageKey];
  const today = utcToday();
  const url = new URL(context.request.url);
  const faceted = archive && ["q", "category", "difficulty"].some(name => url.searchParams.get(name));
  const canonical = new URL(canonicalUrlForPageKey(pageKey));
  const pageNumber = Number.parseInt(url.searchParams.get("page"), 10);
  if (archive && !faceted && pageNumber > 1 && pageNumber <= Math.ceil(publishedQuestions(today).length / questionsPerPage)) {
    canonical.searchParams.set("page", pageNumber);
  }
  const content = archive ? renderArchive(url.searchParams, today) : `
    <header class="quiz-header">
      <h1>Daily Cricket Quiz</h1>
      <p>Test your cricket knowledge with a new Mystery Cricketer question each day.</p>
      <time datetime="${today}">${formattedDate(today)}</time>
    </header>
    <section class="retention-grid quiz-daily">${renderDailyQuestionCard(questionForDate(today))}</section>`;

  return renderSpaPage(context, {
    title: page.title,
    description: page.description,
    canonical: canonical.href,
    robots: faceted ? "noindex, follow" : "index, follow",
    htmlTransform(html) {
      const layout = html
        .replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/u, (_, start, end) => `${start}<div class="quiz-page">${content}</div>${end}`)
        .replace(/<script type="module" src="\/app\.js[^"]*"><\/script>/u, '<script type="module" src="/ui/cricket-quiz.js"></script>');
      return setElementHidden(setElementHidden(layout, "data-site-nav", false), "data-feedback-toggle", true);
    },
  });
}
