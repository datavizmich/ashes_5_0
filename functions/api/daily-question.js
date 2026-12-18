import { utcToday } from "../../site/shared/retention.js";
import { questionForDate } from "../_lib/daily-question.js";
import { json, methodNotAllowed } from "../_lib/http.js";

export function onRequestGet() {
  const date = utcToday();
  const { id, era, title, clue, options, correct, stat, detail, url, difficulty } = questionForDate(date);
  return json({ date, question: { id, era, title, clue, options, correct, stat, detail, url, difficulty } });
}

export const onRequest = methodNotAllowed;
