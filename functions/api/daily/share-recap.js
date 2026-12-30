import { dailyShareOutcome } from "../../../site/shared/daily-share.js";
import { dayIndex, utcToday } from "../../../site/shared/retention.js";
import { validateDailyParticipantId } from "../../_lib/daily.js";
import { loadPersonalDailyProgress } from "../../_lib/daily-progress.js";
import { questionForDate } from "../../_lib/daily-question.js";
import { ensureDailyStoreSchema } from "../../_lib/daily-store.js";
import { errorResponse, json, methodNotAllowed } from "../../_lib/http.js";

async function answeredQuestionCorrectly(db, participantId, date) {
  const question = questionForDate(date);
  const answer = await db.prepare(`
    SELECT choice FROM daily_question_answers
    WHERE answer_date = ?1 AND question_id = ?2 AND participant_id = ?3
  `).bind(date, question.id, participantId).first();
  return answer ? answer.choice === question.correct : null;
}

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const date = params.get("date");
  const today = utcToday();
  let participantId;
  try {
    participantId = validateDailyParticipantId(params.get("participantId"));
    dayIndex(date);
    if (date > today) throw new Error("Invalid UTC date.");
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }

  try {
    const { DB } = env;
    await ensureDailyStoreSchema(DB);
    const ashesId = `daily-ashes-${date}`;
    const worldCupId = `daily-worldcup-${date}`;
    const [attempts, personal, quizCorrect] = await Promise.all([
      DB.prepare(`
        SELECT challenge_id, json_extract(result_json, '$.matches[0].result') AS result,
               json_extract(result_json, '$.matches[0].summary') AS summary
        FROM daily_attempts
        WHERE challenge_id IN (?1, ?2) AND participant_id = ?3 AND attempt_mode = 'ranked'
          AND simulation_complete = 1 AND hidden_from_public = 0 AND json_valid(result_json)
      `).bind(ashesId, worldCupId, participantId).all(),
      date === today ? loadPersonalDailyProgress(DB, participantId, today).catch(() => null) : null,
      answeredQuestionCorrectly(DB, participantId, date).catch(() => null),
    ]);

    const results = {};
    for (const attempt of attempts.results ?? []) {
      const competition = attempt.challenge_id === worldCupId ? "worldcup" : "ashes";
      const outcome = dailyShareOutcome(attempt, competition);
      if (outcome) results[competition] = outcome;
    }
    return json({ ok: true, date, results, quizCorrect, streak: personal?.current ?? null });
  } catch {
    return errorResponse(503, "Daily recap details are temporarily unavailable.");
  }
}

export const onRequest = methodNotAllowed;
