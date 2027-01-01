import { validateDailyParticipantId } from "../../_lib/daily.js";
import { ensureDailyStoreSchema, fetchDailyAttemptById } from "../../_lib/daily-store.js";
import { errorResponse, json, methodNotAllowed, readJson } from "../../_lib/http.js";
import { checkRateLimit } from "../../_lib/security.js";

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return errorResponse(403, "Please share from this website.");
  if (!checkRateLimit(request, "daily-invite", { limit: 30 }).allowed) return errorResponse(429, "Please try sharing again in a moment.");
  let participantId, attemptId;
  try {
    const payload = await readJson(request, { maxBytes: 2000 });
    participantId = validateDailyParticipantId(payload?.participantId);
    attemptId = payload?.attemptId;
    if (typeof attemptId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(attemptId)) return errorResponse(400, "Invalid result.");
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }
  try {
    const { DB } = env;
    await ensureDailyStoreSchema(DB);
    const attempt = await fetchDailyAttemptById(DB, attemptId);
    if (attempt?.participantId !== participantId || attempt.attemptMode !== "ranked" ||
        !attempt.simulationComplete || attempt.hiddenFromPublic) {
      return errorResponse(404, "This result is unavailable for sharing.");
    }
    const results = await DB.batch([
      DB.prepare("INSERT INTO daily_result_invites (token, attempt_id) VALUES (?1, ?2) ON CONFLICT(attempt_id) DO NOTHING")
        .bind(crypto.randomUUID(), attemptId),
      DB.prepare("SELECT token FROM daily_result_invites WHERE attempt_id = ?1").bind(attemptId),
    ]);
    return json({ ok: true, token: results[1].results[0].token });
  } catch {
    return errorResponse(503, "Could not prepare the invite link.");
  }
}

export const onRequest = methodNotAllowed;
