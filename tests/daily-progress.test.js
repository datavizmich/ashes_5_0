import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { loadDailyProgress } from '../functions/_lib/daily-progress.js';
import { buildDailyResultsLeaderboard } from '../site/shared/daily-ashes.js';
import { recentDailyDays, nextDailyResetText, recentDailyRecordText } from '../site/shared/daily-progress.js';

function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE daily_attempts (participant_id TEXT, display_name TEXT, completed_at TEXT,
    challenge_id TEXT, attempt_mode TEXT, simulation_complete INTEGER, hidden_from_public INTEGER, result_json TEXT)`);
  return {sql, prepare(query) {
    return {bind(...values) {return {async all() {return {results: sql.prepare(query).all(...values)};}};}};
  }};
}

test('streak podium counts consecutive UTC days across formats, excludes practice, hidden and late games', async () => {
  const db = database();
  const add = (participant, day, format = 'ashes', options = {}) => db.sql.prepare('INSERT INTO daily_attempts VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(participant, options.name ?? participant, `${options.completedDay ?? day}T12:00:00Z`, `daily-${format}-${day}`, options.mode ?? 'ranked', options.complete ?? 1, options.hidden ?? 0, null);
  for (const day of ['2026-11-10', '2026-11-11', '2026-11-12']) add('alice', day);
  add('alice', '2026-11-12', 'worldcup');
  add('alice', '2026-11-13', 'ashes', {mode: 'practice'});
  add('alice', '2026-11-14', 'ashes', {hidden: 1});
  add('bob', '2026-11-12'); add('bob', '2026-11-13', 'worldcup');
  add('bob', '2026-11-14', 'ashes', {complete: 0});
  add('carol', '2026-11-14');
  add('late', '2026-11-10', 'ashes', {completedDay: '2026-11-14'});
  add('future', '2026-11-15');
  const result = await loadDailyProgress(db, 'bob', '2026-11-14');
  assert.deepEqual(result.topStreaks.map(entry => [entry.displayName, entry.days]), [['alice', 3], ['bob', 2], ['carol', 1]]);
  assert.equal(result.personal.current, 2); // Yesterday's streak remains alive.
  assert.equal(result.personal.gamesPlayed, 2);
  assert.equal(result.personal.best, 2);
  assert.ok(!JSON.stringify(result.topStreaks).includes('participant'));
  const expired = await loadDailyProgress(db, 'bob', '2026-11-15');
  assert.equal(expired.personal.current, 0);
  assert.equal(expired.personal.best, 2);
  db.sql.close();
});

test('all finishers are ranked, including the current player below the podium', () => {
  const make = (id, summary, result, extras = {}) => ({id, displayName: id, simulationComplete: true,
    attemptMode: 'ranked', result: {matches: [{summary, result}]}, ...extras});
  const attempts = [
    make('loss-big', 'Lost by 80 runs', 'loss'), make('draw', 'Match drawn', 'draw'),
    make('loss-small', 'Lost by 4 runs', 'loss'), make('wicket-loss', 'Lost by 1 wicket', 'loss'),
    make('innings-win', 'Won by an innings and 1 run', 'win'), make('wicket-win', 'Won by 2 wickets', 'win'),
    make('run-win', 'Won by 40 runs', 'win'), make('practice', 'Won by 100 runs', 'win', {attemptMode: 'practice'}),
    make('hidden', 'Won by 100 runs', 'win', {hiddenFromPublic: true}),
  ];
  const board = buildDailyResultsLeaderboard(attempts, 'loss-small');
  assert.equal(board.entries.length, 7);
  assert.equal(board.totalWinners, 3);
  assert.deepEqual(board.entries.map(entry => entry.attemptId), ['innings-win', 'wicket-win', 'run-win', 'draw', 'loss-small', 'loss-big', 'wicket-loss']);
  assert.equal(board.entries.find(entry => entry.isCurrentUser).rank, 5);
});

test('a saved win without a numeric margin is still ranked as a win', () => {
  const attempts = [
    {id: 'win', result: {matches: [{result: 'win', summary: 'Won the Test'}]}},
    {id: 'draw', result: {matches: [{result: 'draw', summary: 'Match drawn'}]}},
  ];
  const board = buildDailyResultsLeaderboard(attempts);
  assert.equal(board.totalWinners, 1);
  assert.equal(board.entries[0].attemptId, 'win');
  assert.equal(board.entries[0].outcome, 'win');
});

test('calendar spans month boundaries and reset countdown uses UTC', () => {
  const days = recentDailyDays({ashes: ['2026-10-31'], worldcup: ['2026-11-01']}, '2026-11-02');
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2026-10-27');
  assert.equal(days.filter(day => day.completed).length, 2);
  assert.match(nextDailyResetText(new Date('2026-11-14T23:30:00Z')), /0h 30m/);
  assert.doesNotMatch(nextDailyResetText(), /UTC/);
});

test('seven-day records keep formats separate and count only ranked on-time results in the inclusive window', async () => {
  const db = database();
  const add = (participant, day, format, outcome, options = {}) => db.sql.prepare('INSERT INTO daily_attempts VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(participant, participant, `${options.completedDay ?? day}T12:00:00Z`, `daily-${format}-${day}`, options.mode ?? 'ranked', options.complete ?? 1, 0, options.raw ?? JSON.stringify({matches: [{result: outcome}]}));
  add('alice', '2026-10-26', 'ashes', 'win'); // Outside the window.
  add('alice', '2026-10-27', 'ashes', 'win'); // First included day.
  add('alice', '2026-10-28', 'ashes', 'loss');
  add('alice', '2026-10-29', 'ashes', 'draw');
  add('alice', '2026-10-30', 'worldcup', 'win');
  add('alice', '2026-10-31', 'worldcup', 'loss');
  add('alice', '2026-11-01', 'worldcup', 'draw');
  add('alice', '2026-11-02', 'ashes', 'win'); // Today.
  add('alice', '2026-11-03', 'ashes', 'win'); // Future.
  add('bob', '2026-11-02', 'ashes', 'win');
  add('alice', '2026-11-02', 'worldcup', 'win', {mode: 'practice'});
  add('alice', '2026-10-30', 'ashes', 'win', {complete: 0});
  add('alice', '2026-10-31', 'ashes', 'win', {completedDay: '2026-11-01'});
  add('alice', '2026-11-01', 'ashes', 'win', {raw: 'broken json'});
  const result = await loadDailyProgress(db, 'alice', '2026-11-02');
  assert.deepEqual(result.personal.lastSevenDays, {
    ashes: {wins: 2, losses: 1, draws: 1}, worldcup: {wins: 1, losses: 1, draws: 1},
  });
  const empty = await loadDailyProgress(db, 'new-player', '2026-11-02');
  assert.deepEqual(empty.personal.lastSevenDays.ashes, {wins: 0, losses: 0, draws: 0});
  db.sql.close();
});

test('record labels distinguish ties, draws, empty records and unavailable data', () => {
  assert.equal(recentDailyRecordText({wins: 1, losses: 2, draws: 1}, 'ashes'), '1 win · 2 losses · 1 draw');
  assert.equal(recentDailyRecordText({wins: 2, losses: 1, draws: 2}, 'worldcup'), '2 wins · 1 loss · 2 ties');
  assert.equal(recentDailyRecordText({wins: 0, losses: 0, draws: 0}, 'ashes'), '0 wins · 0 losses');
  assert.equal(recentDailyRecordText(null, 'ashes'), 'Unavailable');
});

test('the history migration provides an index for personal ranked history', () => {
  const db = database();
  const migration = readFileSync(new URL('../migrations/0005_daily_history_index.sql', import.meta.url), 'utf8');
  db.sql.exec(migration);
  db.sql.exec(migration); // Safe when the runtime schema setup already created it.
  const plan = db.sql.prepare(`EXPLAIN QUERY PLAN SELECT challenge_id, completed_at FROM daily_attempts
    WHERE participant_id = ?1 AND attempt_mode = 'ranked' AND simulation_complete = 1
    ORDER BY completed_at`).all('alice');
  assert.ok(plan.some(row => row.detail.includes('USING INDEX idx_daily_ranked_participant_history')));
  db.sql.close();
});
