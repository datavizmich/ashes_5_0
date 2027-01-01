import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { ensureDailyStoreSchema, rankedDailyUsesDraftOrder, saveDailyAttemptResult } from '../functions/_lib/daily-store.js';
import { onRequestGet, onRequestPost } from '../functions/api/daily/comparison.js';
import { onRequestPost as createInvite } from '../functions/api/daily/invite.js';

async function comparisonDatabase() {
  const sql = new DatabaseSync(':memory:');
  const db = {
    prepare(query) {

      const bound = values => ({
        sql: query,
        async all() { return {results: sql.prepare(query).all(...values)}; },
        async first() { return sql.prepare(query).get(...values) ?? null; },
        async run() { return sql.prepare(query).run(...values); },
      });
      return {...bound([]), bind: (...values) => bound(values), sql: query};
    },
    async batch(statements) {
      return Promise.all(statements.map(statement => statement.sql?.startsWith('SELECT') ? statement.all() : statement.run()));
    },
  };
  sql.exec('CREATE TABLE players (id TEXT PRIMARY KEY)');
  await ensureDailyStoreSchema(db);
  sql.exec(readFileSync(new URL('../migrations/0009_daily_result_invites.sql', import.meta.url), 'utf8'));
  return { db, sql };
}

test('ranked batting order is consistent within a daily challenge', async t => {
  const { db, sql } = await comparisonDatabase();
  t.after(() => sql.close());
  const previousDaily = 'daily-ashes-2026-11-14';
  const newDaily = 'daily-ashes-2026-11-15';
  const addCompleted = sql.prepare(`INSERT INTO daily_attempts
    (id,challenge_id,participant_id,attempt_mode,submission_key,draft_complete,simulation_complete,result_json,created_at,updated_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, ?, '2026-11-14', '2026-11-14')`);
  addCompleted.run('legacy', previousDaily, 'p1', 'ranked', 'k1', JSON.stringify({ matches: [] }));
  addCompleted.run('practice', newDaily, 'p2', 'practice', 'k2', JSON.stringify({ matches: [] }));
  assert.equal(await rankedDailyUsesDraftOrder(db, previousDaily), false);
  assert.equal(await rankedDailyUsesDraftOrder(db, newDaily), true);
  addCompleted.run('fresh', newDaily, 'p3', 'ranked', 'k3', JSON.stringify({ draftBattingOrder: true }));
  assert.equal(await rankedDailyUsesDraftOrder(db, newDaily), true);
});

test('shared daily results expose only public comparison fields and reject hidden or practice attempts', async t => {
  const { db, sql } = await comparisonDatabase();
  t.after(() => sql.close());
  for (const [id, mode, hidden, complete] of [['public','ranked',0,1],['practice','practice',0,1],['hidden','ranked',1,1],['unfinished','ranked',0,0]]) {
    sql.prepare(`INSERT INTO daily_attempts (id,challenge_id,participant_id,attempt_mode,submission_key,display_name,
      draft_complete,simulation_complete,hidden_from_public,result_json,created_at,updated_at,completed_at)
      VALUES (?, 'daily-ashes-2026-11-14', ?, ?, ?, 'Alice', 1, ?, ?, ?, '2026-11-14', '2026-11-14','2026-11-14')`)
      .run(id, `secret-participant-${id}`, mode, `submission-${id}`, complete, hidden,
        JSON.stringify({matches:[{result:'loss',summary:'Lost by 5 runs'}],secret:'PRIVATE LINEUP'}));
  }
  const get = id => onRequestGet({request:new Request(`https://ashes-5-0.co.uk/api/daily/comparison?id=${id}`),env:{DB:db}});
  const response = await get('public');
  assert.equal(response.status,200);
  const payload = await response.json();
  assert.deepEqual(Object.keys(payload.comparison).sort(), ['attemptId','competition','date','displayName','margin','rank'].sort());
  assert.equal(payload.comparison.margin,'Lost by 5 runs');
  assert.ok(!JSON.stringify(payload).includes('secret'));
  for (const id of ['practice','hidden','unfinished','missing']) assert.equal((await get(id)).status,404);
  assert.equal((await get('!')).status,400);
});


test('new invite tokens are stable and comparisons reveal selections only to completed recipients', async t => {
  const { db, sql } = await comparisonDatabase();
  t.after(() => sql.close());
  const match = name => ({
    matches: [{ result: 'win', summary: 'Won by 5 runs', innings: [{ label: 'First innings', score: '200/8' }] }],
    userTeam: { overall: 89 },
    userLineup: [{ name }],
  });
  const seed = (id, participant, done, mode = 'ranked') => sql.prepare(`
    INSERT INTO daily_attempts (id, challenge_id, participant_id, attempt_mode, submission_key, display_name,
      draft_complete, simulation_complete, result_json, created_at, updated_at, completed_at)
    VALUES (?, 'daily-worldcup-2026-11-14', ?, ?, ?, 'Player', 1, ?, ?, '2026-11-14', '2026-11-14', '2026-11-14')
  `).run(id, participant, mode, `submit-${id}`, done, done ? JSON.stringify(match(id + ' XI')) : null);
  const challenger = 'test-invite-challenger';
  const recipient = 'test-invite-recipient';
  seed('creator', challenger, 1);
  seed('receiver', recipient, 0);
  seed('practice-only', recipient, 1, 'practice');
  const post = (endpoint, handler, payload) => handler({
    env: { DB: db },
    request: new Request(`https://ashes-5-0.co.uk/api/daily/${endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }),
  });
  const get = id => onRequestGet({
    request: new Request(`https://ashes-5-0.co.uk/api/daily/comparison?id=${id}`), env: { DB: db },
  });
  const create = participantId => post('invite', createInvite, { attemptId: 'creator', participantId });
  assert.equal((await create(recipient)).status, 404);
  const { token } = await (await create(challenger)).json();
  assert.match(token, /^[a-f0-9-]{36}$/);
  assert.equal((await (await create(challenger)).json()).token, token);
  const preview = await (await get(token)).json();
  assert.deepEqual(Object.keys(preview.comparison).sort(), ['competition', 'date', 'displayName', 'margin']);
  assert.equal(preview.comparison.competition, 'worldcup');

  const compare = () => post('comparison', onRequestPost, { id: token, participantId: recipient });
  assert.equal((await compare()).status, 403);
  await saveDailyAttemptResult(db, 'receiver', match('Receiver XI'), '2026-11-14', 'Recipient');
  await saveDailyAttemptResult(db, 'receiver', match('Different XI'), '2026-11-15', 'Different name');
  const { comparison } = await (await compare()).json();
  assert.deepEqual(comparison.challenger.xi, ['creator XI']);
  assert.deepEqual(comparison.recipient.xi, ['Receiver XI']);
  assert.equal(comparison.recipient.rating, 89);
  assert.equal(comparison.recipient.innings[0].score, '200/8');
  assert.doesNotMatch(JSON.stringify(comparison), /test-invite-|submit-|Different/);
  assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM daily_attempts WHERE attempt_mode = 'ranked'").get().count, 2);
  sql.prepare("UPDATE daily_attempts SET hidden_from_public = 1 WHERE id = 'creator'").run();
  assert.equal((await get(token)).status, 404);
});
