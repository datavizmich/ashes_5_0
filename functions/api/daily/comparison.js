import { json, errorResponse, methodNotAllowed, readJson } from "../../_lib/http.js";
import {
  ensureDailyStoreSchema,
  fetchDailyAttemptById,
  fetchRankedDailyAttemptByParticipant,
  listCompletedRankedDailyAttempts,
} from "../../_lib/daily-store.js";
import { buildDailyResultsLeaderboard } from "../../../site/shared/daily-ashes.js";
import { dailyShareOutcome } from "../../../site/shared/daily-share.js";
import { utcToday } from "../../../site/shared/retention.js";
import { validateDailyParticipantId } from "../../_lib/daily.js";
import { checkRateLimit } from "../../_lib/security.js";

const tokenPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const unavailable = () => errorResponse(404, "This shared result is unavailable.");

async function getInvitedAttempt(db, reference) {
  if (!tokenPattern.test(reference)) return fetchDailyAttemptById(db, reference);
  const invite = await db.prepare("SELECT attempt_id FROM daily_result_invites WHERE token = ?1").bind(reference).first();
  return invite ? fetchDailyAttemptById(db, invite.attempt_id) : null;
}

function publicAttempt(attempt, competition) {
  const match = attempt.result?.matches?.[0];
  return {
    margin: dailyShareOutcome(match, competition),
    rating: attempt.result?.userTeam?.overall ?? null,
    innings: (match?.innings ?? []).map(({ label, score }) => ({ label, score })),
    xi: (attempt.result?.userLineup ?? []).map(({ name }) => name),
  };
}

async function comparison({ request, env }, includeDetails) {
  if (!checkRateLimit(request, "daily-comparison", { limit: 90 }).allowed) return errorResponse(429, "Please try again in a moment.");
  let reference, participantId;
  try {
    if (includeDetails) {
      const payload = await readJson(request, { maxBytes: 2000 });
      reference = payload?.id;
      participantId = validateDailyParticipantId(payload?.participantId);
    } else {
      reference = new URL(request.url).searchParams.get("id");
    }
    if (typeof reference !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(reference)) return errorResponse(400, "Invalid result link.");
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }

  try {
    const { DB } = env;
    await ensureDailyStoreSchema(DB);
    const attempt = await getInvitedAttempt(DB, reference);
    if (attempt?.attemptMode !== "ranked" || !attempt.simulationComplete || attempt.hiddenFromPublic) return unavailable();
    const key = attempt.challengeId.match(/^daily-(ashes|worldcup)-(\d{4}-\d{2}-\d{2})$/);
    if (!key || key[2] > utcToday()) return unavailable();
    const [, competition, date] = key;
    const displayName = attempt.displayName || "Anonymous challenger";
    const margin = dailyShareOutcome(attempt.result?.matches?.[0], competition);
    if (includeDetails) {
      const recipient = await fetchRankedDailyAttemptByParticipant(DB, attempt.challengeId, participantId);
      if (!recipient?.simulationComplete || !recipient.result) return errorResponse(403, "Complete this daily to compare results.");
      return json({ ok: true, comparison: {
        competition, date, displayName, challenger: publicAttempt(attempt, competition),
        recipient: publicAttempt(recipient, competition), sameResult: recipient.id === attempt.id,
      } });
    }
    if (tokenPattern.test(reference)) {
      return json({ ok: true, comparison: { competition, date, displayName, margin } });
    }

    // Keep existing links working with their original response shape.
    const attempts = await listCompletedRankedDailyAttempts(DB, attempt.challengeId);
    const entry = buildDailyResultsLeaderboard(attempts).entries.find(row => row.attemptId === reference);
    if (!entry) return unavailable();
    return json({ ok: true, comparison: {
      competition, date, displayName: entry.displayName, margin: entry.margin, rank: entry.rank, attemptId: reference,
    } });
  } catch {
    return errorResponse(503, "Could not load the shared result.");
  }
}

export const onRequestGet = context => comparison(context, false);
export const onRequestPost = context => comparison(context, true);
export const onRequest = methodNotAllowed;
