const COMPETITION_LABELS = { ashes: "Ashes", worldcup: "World Cup" };
const SHARE_MARGIN = /^(?:(?:Won|Lost) by (?:an innings and )?[0-9]+ (?:runs?|wickets?)|Match (?:drawn|tied)|(?:Won|Lost) the (?:Test|ODI))$/u;
const isShareMargin = value => typeof value === "string" && SHARE_MARGIN.test(value);

export function dailyShareOutcome(match, competition) {
  if (isShareMargin(match?.summary)) return match.summary;
  if (match?.result === "draw") return competition === "worldcup" ? "Match tied" : "Match drawn";
  const format = competition === "worldcup" ? "ODI" : "Test";
  if (match?.result === "win") return `Won the ${format}`;
  if (match?.result === "loss") return `Lost the ${format}`;
  return null;
}

export function buildDailyShareRecap({ competition, date, outcome, url, practice = false, details = null }) {
  const extra = !practice && details?.date === date ? details : null;
  const results = { ...extra?.results, [competition]: outcome };
  const rows = [];
  for (const [key, label] of Object.entries(COMPETITION_LABELS)) {
    if (isShareMargin(results[key])) rows.push({ label, value: results[key] });
  }
  if (typeof extra?.quizCorrect === "boolean") {
    rows.push({ label: "Mystery Cricketer", value: extra.quizCorrect ? "Correct" : "Incorrect" });
  }
  if (Number.isSafeInteger(extra?.streak) && extra.streak > 0) {
    rows.push({ label: "Streak", value: `${extra.streak} ${extra.streak === 1 ? "day" : "days"}` });
  }
  return {
    title: "Ashes 5-0",
    subtitle: `${practice ? "Daily practice" : "Daily recap"} · ${date}`,
    rows,
    prompt: practice ? "Try the daily challenge" : "Can you beat me?",
    url,
    fileName: `ashes-5-0-${practice ? "practice" : "daily"}-${date}.png`,
  };
}

export function formatDailyShare(recap, { includeUrl = true } = {}) {
  return [
    `${recap.title} — ${recap.subtitle}`,
    "",
    ...recap.rows.map(({ label, value }) => `${label}: ${value}`),
    "",
    recap.prompt,
    ...(includeUrl && recap.url ? [recap.url] : []),
  ].join("\n");
}
