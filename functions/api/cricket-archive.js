import { publishedQuestions, questionClue } from "../_lib/cricket-archive.js";
import { errorResponse, json, methodNotAllowed, readJson } from "../_lib/http.js";
import { checkRateLimit } from "../_lib/security.js";

export async function onRequestPost({ request }) {
  if (!checkRateLimit(request, "cricket-archive", { limit: 90 }).allowed) {
    return errorResponse(429, "Please wait a moment before trying again.");
  }
  try {
    const { id, choice } = await readJson(request, { maxBytes: 2000 }) ?? {};
    const published = publishedQuestions().find(({ question }) => question.id === id);
    if (!published) return errorResponse(404, "This question is unavailable in the archive.");
    const { question } = published;
    if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) {
      return errorResponse(400, "Choose one of the listed answers.");
    }
    const { correct, stat, detail, url } = question;
    return json({ question: { ...questionClue(question), correct, stat, detail, url }, answer: { choice } });
  } catch (error) {
    return errorResponse(error.status ?? 400, error.message);
  }
}

export const onRequest = methodNotAllowed;
