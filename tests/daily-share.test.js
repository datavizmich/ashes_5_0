import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

import { onRequestGet } from '../functions/api/daily/share-recap.js';
import { questionForDate } from '../functions/_lib/daily-question.js';
import { ensureDailyStoreSchema } from '../functions/_lib/daily-store.js';
import { buildDailyShareRecap, dailyShareOutcome, formatDailyShare } from '../site/shared/daily-share.js';
import { utcToday } from '../site/shared/retention.js';

const date = '2026-12-30';
const url = 'https://ashes-5-0.co.uk/daily?compare=public-result';

test('the daily recap shares a single result immediately and adds only same-date results when available', () => {
  const base = { competition: 'ashes', date, outcome: 'Won by 36 runs', url };
  const solo = formatDailyShare(buildDailyShareRecap(base));
  assert.equal(solo, `Ashes 5-0 — Daily recap · ${date}\n\nAshes: Won by 36 runs\n\nCan you beat me?\n${url}`);
  const recap = buildDailyShareRecap({ ...base, details: {
    date, results: { ashes: 'Lost by 36 runs', worldcup: 'Won by 4 wickets' }, quizCorrect: true, streak: 12,
    answer: 'Hidden quiz answer', selections: ['Hidden player'],
  } });
  assert.deepEqual(recap.rows, [
    { label: 'Ashes', value: 'Won by 36 runs' },
    { label: 'World Cup', value: 'Won by 4 wickets' },
    { label: 'Mystery Cricketer', value: 'Correct' },
    { label: 'Streak', value: '12 days' },
  ]);
  assert.doesNotMatch(formatDailyShare(recap), /Hidden/);
  assert.doesNotMatch(formatDailyShare(recap, { includeUrl: false }), /https:/);
  assert.equal(formatDailyShare(buildDailyShareRecap({ ...base, details: {
    date: '2026-12-29', results: { worldcup: 'Won by 4 wickets' }, quizCorrect: true, streak: 12,
  } })), solo);
});

test('daily recap margins exclude lineup text and distinguish ties, draws and innings wins', () => {
  assert.equal(dailyShareOutcome({ summary: 'Won by an innings and 12 runs', result: 'win' }, 'ashes'), 'Won by an innings and 12 runs');
  assert.equal(dailyShareOutcome({ summary: 'Player name made the difference', result: 'win' }, 'ashes'), 'Won the Test');
  assert.equal(dailyShareOutcome({ result: 'draw' }, 'worldcup'), 'Match tied');
  assert.equal(dailyShareOutcome({ result: 'draw' }, 'ashes'), 'Match drawn');
  const recap = buildDailyShareRecap({
    competition: 'worldcup', date, outcome: 'Match tied', url, practice: true,
    details: { date, results: { ashes: 'Won by 36 runs' }, quizCorrect: false, streak: 12 },
  });
  assert.deepEqual(recap.rows, [{ label: 'World Cup', value: 'Match tied' }]);
});

test('recap API returns only the participant’s shareable results, quiz status, and current streak', async t => {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  const DB = {
    prepare(query) {
      const bind = values => ({
        async all() { return { results: sql.prepare(query).all(...values) }; },
        async first() { return sql.prepare(query).get(...values) ?? null; },
        async run() { return sql.prepare(query).run(...values); },
      });
      return { ...bind([]), bind: (...values) => bind(values) };
    },
    async batch(statements) { return Promise.all(statements.map(statement => statement.run())); },
  };
  sql.exec('CREATE TABLE players (id TEXT PRIMARY KEY)');
  await ensureDailyStoreSchema(DB);
  sql.exec(readFileSync(new URL('../migrations/0007_daily_question_answers.sql', import.meta.url), 'utf8'));

  const today = utcToday();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const owner = 'recap-participant-owner';
  const other = 'recap-participant-other';
  const insert = sql.prepare(`INSERT INTO daily_attempts (id, challenge_id, participant_id, attempt_mode,
    submission_key, draft_complete, simulation_complete, hidden_from_public, result_json, created_at, updated_at, completed_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?)`);
  const save = (id, competition, day, participant, summary, mode = 'ranked', hidden = 0) => {
    insert.run(id, `daily-${competition}-${day}`, participant, mode, `submission-${id}`, hidden,
      JSON.stringify({ matches: [{ summary }], userLineup: ['Hidden player'] }), day, day, day);
  };
  save('ashes', 'ashes', today, owner, 'Won by 36 runs');
  save('worldcup', 'worldcup', today, owner, 'Lost by 1 wicket');
  save('previous', 'ashes', yesterday, owner, 'Match drawn');
  save('practice', 'worldcup', today, owner, 'Won by 10 wickets', 'practice');
  save('hidden', 'ashes', today, other, 'Won by 999 runs', 'ranked', 1);
  const question = questionForDate(today);
  sql.prepare('INSERT INTO daily_question_answers VALUES (?, ?, ?, ?)').run(today, question.id, owner, question.correct);

  const get = (participantId, date) => onRequestGet({
    request: new Request(`https://ashes-5-0.co.uk/api/daily/share-recap?${new URLSearchParams({ participantId, date })}`),
    env: { DB },
  });
  const response = await get(owner, today);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    ok: true, date: today, results: { ashes: 'Won by 36 runs', worldcup: 'Lost by 1 wicket' }, quizCorrect: true, streak: 2,
  });
  const archived = await (await get(owner, yesterday)).json();
  assert.deepEqual(archived, { ok: true, date: yesterday, results: { ashes: 'Match drawn' }, quizCorrect: null, streak: null });
  const moderated = await (await get(other, today)).json();
  assert.deepEqual(moderated.results, {});
  assert.equal(moderated.quizCorrect, null);
  assert.equal((await get(owner, '2026-02-30')).status, 400);
  assert.equal((await get('!', today)).status, 400);
});
