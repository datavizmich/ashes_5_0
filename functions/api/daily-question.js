import { utcToday } from "../../site/shared/retention.js";
import { questionForDate } from "../_lib/daily-question.js";
import { validateDailyParticipantId } from "../_lib/daily.js";
import { errorResponse, json, methodNotAllowed, readJson } from "../_lib/http.js";
import { checkRateLimit } from "../_lib/security.js";

function questionResponse(date, question, answer = null) {
  const { id, era, title, clue, options, correct, stat, detail, url, difficulty } = question;
  return json({
    date,
    question: {
      id, era, title, clue, options, difficulty,
      ...(answer ? { correct, stat, detail, url } : {}),
    },
    answer,
  });
}

async function questionAnswer(db, date, question, participantId, choice) {
  const tally = db.prepare(`
    SELECT choice, COUNT(*) AS count, MAX(participant_id = ?3) AS picked
    FROM daily_question_answers
    WHERE answer_date = ?1 AND question_id = ?2 AND EXISTS (
      SELECT 1 FROM daily_question_answers
      WHERE answer_date = ?1 AND question_id = ?2 AND participant_id = ?3
    )
    GROUP BY choice
  `).bind(date, question.id, participantId);

  const result = choice === undefined
    ? await tally.all()
    : (await db.batch([
        db.prepare(`
          INSERT INTO daily_question_answers (answer_date, question_id, participant_id, choice)
          VALUES (?1, ?2, ?3, ?4)
          ON CONFLICT (answer_date, question_id, participant_id) DO NOTHING
        `).bind(date, question.id, participantId, choice),
        tally,
      ]))[1];

  const saved = result.results.find(row => row.picked);
  if (!saved) return null;
  const counts = question.options.map(() => 0);
  for (const row of result.results) counts[row.choice] = Number(row.count);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const shares = counts.map(count => 100 * count / total);
  const percentages = shares.map(Math.floor);
  // Give leftover percentage points to the largest fractions so the display sums to 100%.
  const remaining = 100 - percentages.reduce((sum, percent) => sum + percent, 0);
  const byFraction = shares.map((share, index) => ({ index, fraction: share - percentages[index] }));
  byFraction.sort((a, b) => b.fraction - a.fraction);
  for (const { index } of byFraction.slice(0, remaining)) percentages[index]++;
  return { choice: saved.choice, total, percentages };
}

export async function onRequestGet({ request, env }) {
  const participant = new URL(request.url).searchParams.get("participantId");
  const date = utcToday();
  const question = questionForDate(date);
  if (participant === null) return questionResponse(date, question);

  let participantId;
  try {
    participantId = validateDailyParticipantId(participant);
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }
  try {
    return questionResponse(date, question, await questionAnswer(env.DB, date, question, participantId));
  } catch {
    return errorResponse(503, "Today’s question is temporarily unavailable. Please try again.");
  }
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return errorResponse(403, "Please guess from this website.");
  }
  if (!checkRateLimit(request, "daily-question", { limit: 60 }).allowed) {
    return errorResponse(429, "Please wait a moment before trying again.");
  }

  let payload, participantId;
  try {
    payload = await readJson(request, { maxBytes: 2000 });
    participantId = validateDailyParticipantId(payload?.participantId);
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }

  const date = utcToday();
  const question = questionForDate(date);
  if (payload.date !== date || payload.questionId !== question.id) {
    return errorResponse(409, "Today’s question has changed. Refresh to try the new question.");
  }
  const { choice } = payload;
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
    return errorResponse(400, "Choose one of the answers to submit a guess.");
  }

  try {
    return questionResponse(date, question, await questionAnswer(env.DB, date, question, participantId, choice));
  } catch {
    return errorResponse(503, "Could not save your guess. Please try again.");
  }
}

export const onRequest = methodNotAllowed;
