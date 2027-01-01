import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { DAILY_GAMES, dailyCardState } from '../site/shared/homepage.js';
import { dailyHistoryStats } from '../site/shared/daily-history.js';
import { nextDailyResetText, recentDailyDays, recentDailyRecordText } from '../site/shared/daily-progress.js';

const app = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');

// Execute the browser's actual request handlers with controlled network timing.
function appFunction(name) {
  const start = app.indexOf(`async function ${name}(`);
  assert.notEqual(start, -1);
  const endings = ['\nfunction ', '\nasync function '].map(marker => app.indexOf(marker, start + 1)).filter(index => index >= 0);
  return app.slice(start, Math.min(...endings));
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {promise, resolve};
}

function leaderboardContext(fetch) {
  const timers = new Set();
  const context = vm.createContext({
    STATE: {leaderboard: {metric: 'selected', period: 'all', mode: 'all'}},
    currentLeaderboardCompetition: () => 'ashes',
    normalizeCompetitionValue: value => value,
    renderLeaderboard() {}, fetch, AbortController, URLSearchParams, Error,
    setTimeout(callback) { timers.add(callback); return callback; },
    clearTimeout(callback) { timers.delete(callback); },
  });
  vm.runInContext(`let leaderboardRequestId = 0; let leaderboardRequestController = null;\n${appFunction('loadLeaderboard')}`, context);
  return {context, timers};
}

test('changing leaderboard filters ignores an older response even if cancellation arrives too late', async () => {
  const requests = [];
  const {context, timers} = leaderboardContext((url, options) => {
    const pending = deferred();
    requests.push({url, signal: options.signal, ...pending});
    return pending.promise;
  });
  const first = context.loadLeaderboard();
  context.STATE.leaderboard.period = '30d';
  const second = context.loadLeaderboard();
  assert.equal(requests[0].signal.aborted, true);
  assert.match(requests[1].url, /period=30d/);
  requests[1].resolve(Response.json({ok: true, totalTeams: 2, entries: [{name: 'Latest'}]}));
  await second;
  requests[0].resolve(Response.json({ok: true, totalTeams: 99, entries: [{name: 'Old'}]}));
  await first;
  assert.equal(context.STATE.leaderboard.totalTeams, 2);
  assert.equal(context.STATE.leaderboard.entries[0].name, 'Latest');
  assert.equal(context.STATE.leaderboard.error, '');
  assert.equal(context.STATE.leaderboard.loading, false);
  assert.equal(timers.size, 0);
});

test('invalid leaderboard success responses show an error instead of an empty leaderboard', async () => {
  for (const body of ['<html>Unavailable</html>', '{}', 'null', '']) {
    const {context} = leaderboardContext(async () => new Response(body));
    await context.loadLeaderboard();
    assert.match(context.STATE.leaderboard.error, /Could not read the leaderboard/);
    assert.equal(context.STATE.leaderboard.loading, false);
  }
});

test('a stalled leaderboard request times out and clears its loading state', async () => {
  const {context, timers} = leaderboardContext((url, {signal}) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }));
  const pending = context.loadLeaderboard();
  for (const timer of timers) timer();
  await pending;
  assert.match(context.STATE.leaderboard.error, /took too long/);
  assert.equal(context.STATE.leaderboard.loading, false);
  assert.equal(timers.size, 0);
});

test('repeated clicks while a daily simulation is pending send only one request', async () => {
  const pending = deferred();
  let requests = 0;
  const context = vm.createContext({
    STATE: {daily: {attempt: {draftComplete: true, id: 'attempt'}}},
    dailyChallengeActive: () => true,
    trackStandardEvent() {}, analyticsModeValue: () => 'daily', renderAll() {},
    dailyApiBasePath: () => '/api/daily', currentDailyChallengeId: () => 'challenge',
    currentDailyDisplayName: () => 'Player',
    postJsonRequest() { requests++; return pending.promise; },
    applyDailyAttemptPayload() {}, announce() {},
  });
  vm.runInContext(appFunction('simulateDailyTest'), context);
  const first = context.simulateDailyTest();
  await context.simulateDailyTest();
  assert.equal(requests, 1);
  pending.resolve({});
  await first;
  assert.equal(context.STATE.daily.loadingAction, false);
});

test('the homepage record loads independently of slow cards and overlapping refresh events share requests', async () => {
  const module = readFileSync(new URL('../site/ui/daily-hub.js', import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
  const nodes = new Map([
    ['[data-personal-record]', {}], ['[data-reset-countdown]', {}],
    ['[data-daily-hub-status]', {}],
    ...DAILY_GAMES.map(game => [`[data-recent-record="${game.key}"]`, {}]),
  ]);
  const events = new Map();
  const cards = DAILY_GAMES.map(() => deferred());
  const requests = [];
  const history = {ashes: [], worldcup: []};
  const context = vm.createContext({
    DAILY_GAMES, dailyCardState, dailyHistoryStats, nextDailyResetText, recentDailyDays, recentDailyRecordText,
    readDailyHistory: () => history, recordDailyCompletion() {},
    AbortController, URLSearchParams, Date,
    setTimeout: () => 0, clearTimeout() {}, setInterval() {},
    window: {addEventListener(name, callback) { events.set(name, callback); }},
    document: {visibilityState: 'visible', addEventListener() {}},
    fetch(url) {
      requests.push(url);
      if (url.startsWith('/api/daily/progress')) return Promise.resolve(Response.json({
        ok: true, topStreaks: [], personal: {current: 3, best: 5, gamesPlayed: 9, history,
          lastSevenDays: {ashes: {wins: 2, losses: 1, draws: 0}, worldcup: {wins: 1, losses: 2, draws: 0}}},
      }));
      return cards[url.includes('/world-cup/') ? 1 : 0].promise;
    },
  });
  vm.runInContext(module, context);
  context.initDailyHub({root: {querySelector: selector => nodes.get(selector) ?? null, addEventListener() {}}, participantId: 'player'});
  await new Promise(setImmediate);
  assert.equal(requests.length, 3);
  assert.match(nodes.get('[data-personal-record]').textContent, /3 day streak/);
  assert.equal(nodes.get('[data-recent-record="ashes"]').textContent, '2 wins · 1 loss');
  assert.equal(nodes.get('[data-recent-record="worldcup"]').textContent, '1 win · 2 losses');
  assert.doesNotMatch(nodes.get('[data-reset-countdown]').textContent, /UTC/);
  events.get('pageshow')();
  events.get('focus')();
  assert.equal(requests.length, 3);
  for (const [index, card] of cards.entries()) card.resolve(Response.json({
    ok: true, challenge: {id: DAILY_GAMES[index].key, date: new Date().toISOString().slice(0, 10)},
  }));
  await new Promise(setImmediate);
  events.get('focus')();
  assert.equal(requests.length, 3);
});

test('a stuck record request leaves a useful fallback instead of permanent loading', async () => {
  const module = readFileSync(new URL('../site/ui/daily-hub.js', import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
  const nodes = new Map([
    ['[data-personal-record]', {textContent: 'Loading your record…'}],
    ['[data-reset-countdown]', {textContent: '00:00 UTC'}],
    ...DAILY_GAMES.map(game => [`[data-recent-record="${game.key}"]`, {textContent: 'Loading…'}]),
  ]);
  const timers = [];
  const context = vm.createContext({
    DAILY_GAMES, dailyCardState, dailyHistoryStats, nextDailyResetText, recentDailyDays, recentDailyRecordText,
    readDailyHistory: () => ({ashes: [], worldcup: []}), recordDailyCompletion() {}, AbortController, URLSearchParams, Date,
    setTimeout(callback) { timers.push(callback); return callback; }, clearTimeout() {}, setInterval() {},
    window: {addEventListener() {}}, document: {visibilityState: 'visible', addEventListener() {}},
    fetch(url) {
      if (url.startsWith('/api/daily/progress')) return new Promise(() => {}); // Simulate a fetch that ignores abort.
      return Promise.resolve(Response.json({ok: true, challenge: {id: 'daily', date: new Date().toISOString().slice(0, 10)}}));
    },
  });
  vm.runInContext(module, context);
  context.initDailyHub({root: {querySelector: selector => nodes.get(selector) ?? null, addEventListener() {}}, participantId: 'player'});
  timers[0]();
  assert.match(nodes.get('[data-personal-record]').textContent, /Can’t load your record/);
  for (const game of DAILY_GAMES) assert.equal(nodes.get(`[data-recent-record="${game.key}"]`).textContent, 'Unavailable');
  assert.doesNotMatch(nodes.get('[data-reset-countdown]').textContent, /UTC/);
});
