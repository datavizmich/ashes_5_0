import { debateForDate, utcToday } from "../../site/shared/retention.js";
import { validateDailyParticipantId } from "../_lib/daily.js";
import { errorResponse, json, methodNotAllowed, readJson } from "../_lib/http.js";
import { checkRateLimit } from "../_lib/security.js";

export async function debateSnapshot(db, date, debate, participantId, choice) {
  const statements = [];
  if (choice !== undefined) statements.push(db.prepare(`
    INSERT INTO selection_debate_votes (vote_date, debate_id, participant_id, choice, updated_at)
    VALUES (?1, ?2, ?3, ?4, ?5)
    ON CONFLICT (vote_date, debate_id, participant_id)
    DO UPDATE SET choice = excluded.choice, updated_at = excluded.updated_at
  `).bind(date, debate.id, participantId, choice, new Date().toISOString()));
  statements.push(db.prepare(`
    SELECT choice, COUNT(*) AS count FROM selection_debate_votes
    WHERE vote_date = ?1 AND debate_id = ?2 GROUP BY choice
  `).bind(date, debate.id));
  statements.push(db.prepare(`
    SELECT choice FROM selection_debate_votes
    WHERE vote_date = ?1 AND debate_id = ?2 AND participant_id = ?3
  `).bind(date, debate.id, participantId));
  // D1 batches are transactional: a change and its returned tally share one snapshot.
  const results = await db.batch(statements);
  const selected = results.at(-1).results[0]?.choice ?? null;
  if (selected === null) return {ok: true, date, debate, choice: null};
  const counts = [0, 0];
  for (const row of results.at(-2).results) counts[row.choice] = Number(row.count);
  const total = counts[0] + counts[1];
  const first = total ? Math.round(counts[0] * 100 / total) : 0;
  return {ok: true, date, debate, choice: selected, counts, total, percentages: total ? [first, 100 - first] : [0, 0]};
}

async function handle(context, voting) {
  const {request, env} = context;
  const origin = request.headers.get("origin");
  if (voting && origin && origin !== new URL(request.url).origin) return errorResponse(403, "Please vote from this website.");
  if (voting && !checkRateLimit(request, "selection-debate", {limit: 60}).allowed) return errorResponse(429, "Please wait a moment before changing your pick again.");
  let participantId, date, debate, payload;
  try {
    payload = voting ? await readJson(request, {maxBytes: 2000}) : Object.fromEntries(new URL(request.url).searchParams);
    if (!payload || typeof payload !== "object") return errorResponse(400, "Invalid vote.");
    participantId = validateDailyParticipantId(payload.participantId);
    date = utcToday();
    debate = debateForDate(date);
    if (voting && (payload.date !== date || payload.debateId !== debate.id || ![0, 1].includes(payload.choice))) {
      return errorResponse(400, "This debate has changed or the choice is invalid. Refresh today's debate.");
    }
  } catch (error) { return errorResponse(error.status ?? 400, error.message); }
  try {
    return json(await debateSnapshot(env.DB, date, debate, participantId, voting ? payload.choice : undefined));
  } catch {
    return errorResponse(503, "Community voting is temporarily unavailable. Please try again.");
  }
}
export const onRequestGet = context => handle(context, false);
export const onRequestPost = context => handle(context, true);
export const onRequest = () => methodNotAllowed();
