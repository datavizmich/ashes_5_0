import { ARCHIVE_SCHEDULE, questionForDate } from "./daily-question.js";
import { dayIndex, utcToday } from "../../site/shared/retention.js";

export function questionClue(question) {
  const { id, era, title, clue, options, difficulty } = question;
  return { id, era, title, clue, options, difficulty };
}

function categoryFor({ era }) {
  if (era.startsWith("ASHES")) return "Ashes";
  if (era.startsWith("WORLD CUP")) return "World Cup";
  return "Other cricket history";
}

export function publishedQuestions(today = utcToday()) {
  const day = dayIndex(today);
  const current = questionForDate(today);
  const count = Math.min(Math.max(0, day), ARCHIVE_SCHEDULE.length - 1);
  const midnight = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(midnight - (index + 1) * 86_400_000).toISOString().slice(0, 10);
    const question = questionForDate(date);
    return { date, category: categoryFor(question), question };
  }).filter(({ question }) => question.id !== current.id);
}
