import { SELECTION_DEBATES } from "../data/selection-debates.js";
export { SELECTION_DEBATES };

// Launch date agreed with the owner: 18 December 2026. Keep fixed after release.
export const RETENTION_LAUNCH_DATE = "2026-12-18";
export const utcToday = () => new Date().toISOString().slice(0, 10);
export function dayIndex(date) {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw new Error("Invalid UTC date.");
  }
  return Math.floor((time - Date.parse(`${RETENTION_LAUNCH_DATE}T00:00:00Z`)) / 86400000);
}
const mod = (n, length) => ((n % length) + length) % length;
export const debateForDate = date => SELECTION_DEBATES[mod(dayIndex(date), SELECTION_DEBATES.length)];

export const QUESTION_ANSWER_KEY = "ashes50.daily-question.v1";
export const LEGACY_ARCHIVE_KEY = "ashes50.archive.v1";

export function readQuestionAnswer(storage, id, date) {
  try {
    const current = JSON.parse(storage.getItem(QUESTION_ANSWER_KEY));
    const answer = current?.id === id && current.date === date
      ? current
      : JSON.parse(storage.getItem(LEGACY_ARCHIVE_KEY))?.[id];
    if (answer?.date === date && [null, 0, 1, 2].includes(answer.choice)) return answer;
  } catch {}
  return null;
}
