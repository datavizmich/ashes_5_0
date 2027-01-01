import assert from "node:assert/strict";
import test from "node:test";
import { publishedQuestions } from "../functions/_lib/cricket-archive.js";
import { ARCHIVE_SCHEDULE, questionForDate } from "../functions/_lib/daily-question.js";
import { onRequestPost } from "../functions/api/cricket-archive.js";
import { RETENTION_LAUNCH_DATE, utcToday } from "../site/shared/retention.js";

const dateAfter = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

test("archive contains only published slots and never contains the active question", () => {
  assert.deepEqual(publishedQuestions(RETENTION_LAUNCH_DATE), []);
  const thirdDay = dateAfter(RETENTION_LAUNCH_DATE, 2);
  assert.deepEqual(publishedQuestions(thirdDay).map(row => row.question.id), ARCHIVE_SCHEDULE.slice(0, 2).reverse());
  const secondCycle = dateAfter(RETENTION_LAUNCH_DATE, ARCHIVE_SCHEDULE.length + 1);
  const archive = publishedQuestions(secondCycle);
  assert.equal(archive.length, ARCHIVE_SCHEDULE.length - 1);
  assert.equal(new Set(archive.map(row => row.question.id)).size, archive.length);
  assert.ok(archive.every(row => row.date < secondCycle && row.question.id !== questionForDate(secondCycle).id));
});

test("historical answers can be revealed without any community database writes", async () => {
  const reveal = (id, choice) => onRequestPost({
    request: new Request("https://ashes-5-0.co.uk/api/cricket-archive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, choice }),
    }),
  });
  const today = utcToday();
  const [first] = publishedQuestions(today);
  if (first) {
    const { question } = first;
    const response = await reveal(question.id, question.correct);
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.question.correct, question.correct);
    assert.equal(payload.question.detail, question.detail);
    assert.deepEqual(payload.answer, { choice: question.correct });
    assert.equal((await reveal(question.id, question.options.length)).status, 400);
  }
  assert.equal((await reveal(questionForDate(today).id, 0)).status, 404);
  assert.equal((await reveal("unknown-question", 0)).status, 404);
  const future = questionForDate(dateAfter(today, 1));
  if (!publishedQuestions(today).some(row => row.question.id === future.id)) {
    assert.equal((await reveal(future.id, 0)).status, 404);
  }
});
