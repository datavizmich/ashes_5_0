import assert from "node:assert/strict";
import test from "node:test";
import { ASHES_SQUADS } from "../site/data/ashes-squads.js";
import { WORLD_CUP_SQUADS } from "../site/data/wc-squads.js";
import { buildSingleLimitedOversMatch, buildSingleTestSeries } from "../site/shared/ashes-sim.js";
import {
  buildMatchWorm,
  formatWormOvers,
  MATCH_PLAYBACK_MS,
  planWormPlayback,
  SERIES_PREVIEW_MS,
  wormMatchStatus,
  wormPlaybackFrame,
} from "../site/shared/match-worm.js";

function innings(total, wickets, balls, options = {}) {
  return { batting: { total, wickets, balls, ...options } };
}

function match(format, inningsData, options = {}) {
  return { format, inningsData, ...options };
}

function assertConsistent(worm) {
  for (const [index, innings] of worm.innings.entries()) {
    assert.deepEqual(innings.points[0], { ball: 0, runs: 0, wickets: 0 });
    assert.deepEqual(innings.points.at(-1), { ball: innings.balls, runs: innings.runs, wickets: innings.wickets });
    assert.equal(worm.markers.filter((marker) => marker.index === index).length, innings.wickets);
    for (let ball = 1; ball < innings.points.length; ball += 1) {
      const point = innings.points[ball];
      const previous = innings.points[ball - 1];
      assert.equal(point.ball, ball);
      assert.ok(point.runs >= previous.runs);
      assert.ok(point.wickets >= previous.wickets);
      if (innings.targetRuns !== null && innings.runs >= innings.targetRuns && ball < innings.balls) {
        assert.ok(point.runs < innings.targetRuns);
      }
    }
  }
  worm.paths.forEach((path, side) => {
    assert.equal(path.at(-1)?.y ?? 0, worm.totals[side]);
    for (let index = 1; index < path.length; index += 1) {
      assert.ok(path[index].x >= path[index - 1].x);
      assert.ok(path[index].y >= path[index - 1].y);
    }
  });
}

test("ODI results use the actual chase length, target and wickets", () => {
  const cases = [
    ["comfortable chase", 242, 2, 251],
    ["final-ball chase", 240, 8, 300],
    ["failed chase", 218, 7, 300],
    ["bowled out early", 102, 10, 121],
    ["early successful chase", 243, 1, 180],
    ["tie", 239, 8, 300],
  ];
  for (const [name, runs, wickets, balls] of cases) {
    const worm = buildMatchWorm(match("limited-overs", {
      user1: innings(239, 8, 300),
      star1: innings(runs, wickets, balls),
    }));
    assert.equal(worm.chase.targetRuns, 240, name);
    assert.equal(worm.xMax, 300, name);
    assert.equal(worm.paths[0].at(-1).x, 300, name);
    assert.deepEqual(worm.paths[1].at(-1), { x: balls, y: runs }, name);
    assertConsistent(worm);
    if (wickets === 10) assert.equal(worm.markers.at(-1).ball, balls, name);
    const plan = planWormPlayback(worm);
    const interval = wormPlaybackFrame(plan, plan[0].end + 5);
    assert.equal(wormMatchStatus(worm, interval), "Target 240", name);
    const nearEnd = wormPlaybackFrame(plan, MATCH_PLAYBACK_MS - 1);
    if (runs >= 240) {
      assert.ok(nearEnd.runs < 240, name);
      assert.equal(worm.paths[1].at(-2).x, balls, name);
    }
    assert.equal(wormPlaybackFrame(plan, MATCH_PLAYBACK_MS).runs, runs, name);
  }
});

test("ODI group games with the opposition batting first keep their original order", () => {
  const worm = buildMatchWorm(match("limited-overs", {
    user1: innings(187, 3, 216),
    star1: innings(184, 10, 270),
  }, { inningsOrder: ["star1", "user1"] }));
  assert.deepEqual(worm.innings.map(({ side }) => side), [1, 0]);
  assert.equal(worm.chase.targetRuns, 185);
  assert.equal(wormMatchStatus(worm, { index: 1, ball: 282, wickets: 5, runs: 162 }), "Your XI need 23 runs from 18 balls");
});

test("Test aggregate paths carry each total forward and hold it while the other side bats", () => {
  const worm = buildMatchWorm(match("tests", {
    user1: innings(350, 10, 620),
    star1: innings(280, 10, 540),
    user2: innings(240, 6, 400, { declared: true }),
    star2: innings(311, 8, 520),
  }, { ballLimit: 2700 }));
  assert.deepEqual(worm.totals, [590, 591]);
  assert.deepEqual(worm.innings.map(({ x }) => x), [0, 620, 1160, 1560]);
  assert.deepEqual(worm.innings.map(({ base }) => base), [0, 0, 350, 280]);
  assert.ok(worm.paths[0].some(({ x, y }) => x === 1160 && y === 350));
  assert.ok(worm.paths[1].some(({ x, y }) => x === 1560 && y === 280));
  assert.equal(worm.chase.targetRuns, 311);
  const plan = planWormPlayback(worm);
  assert.equal(wormMatchStatus(worm, wormPlaybackFrame(plan, plan[1].end)), "Your XI lead by 70 runs");
  assert.equal(wormMatchStatus(worm, wormPlaybackFrame(plan, plan[2].end)), "Declared · Target 311");
  assert.equal(wormMatchStatus(worm, { index: 3, ball: 500, wickets: 8, runs: 287 }), "Opposition XI need 24 runs · 2 wickets left");
  assertConsistent(worm);
});

test("Tests handle fewer innings, an explicit follow-on, all out, ties and time running out", () => {
  const followOn = buildMatchWorm(match("tests", {
    user1: innings(480, 9, 800, { declared: true }),
    star1: innings(135, 10, 370),
    star2: innings(235, 10, 530),
    user2: innings(0, 0, 0, { didNotBat: true }),
  }, { inningsOrder: ["user1", "star1", "star2", "user2"] }));
  assert.deepEqual(followOn.innings.map(({ side }) => side), [0, 1, 1]);
  assert.deepEqual(followOn.totals, [480, 370]);
  assert.equal(followOn.chase, undefined);
  assertConsistent(followOn);

  for (const [runs, wickets, ballsRemaining] of [[180, 10, 120], [251, 10, 0], [233, 4, 0], [243, 10, 5]]) {
    const testMatch = buildMatchWorm(match("tests", {
      user1: innings(320, 10, 620),
      star1: innings(297, 10, 640),
      user2: innings(228, 10, 540),
      star2: innings(runs, wickets, 600 - ballsRemaining),
    }, { ballLimit: 2400 }));
    assert.equal(testMatch.chase.targetRuns, 252);
    assert.deepEqual(testMatch.totals, [548, 297 + runs]);
    assertConsistent(testMatch);
    if (ballsRemaining === 0) {
      assert.match(wormMatchStatus(testMatch, { index: 3, ball: 572, wickets: 4, runs: 216 }), /4\.4 ov left/);
    }
  }
  const short = buildMatchWorm(match("tests", {
    user1: innings(285, 10, 600),
    star1: innings(342, 7, 800),
    user2: innings(0, 0, 0, { didNotBat: true }),
  }, { ballLimit: 1400 }));
  assert.equal(short.innings.length, 2);
  assert.equal(short.xMax, 1400);
  assertConsistent(short);
});

test("replay is deterministic and batter scorecard aggregates anchor runs and wickets", () => {
  const source = match("limited-overs", {
    user1: innings(102, 1, 100, {
      batters: [{ runs: 36, balls: 40, out: true }, { runs: 64, balls: 60, out: false }],
    }),
    star1: innings(88, 6, 300),
  });
  const original = structuredClone(source);
  const worm = buildMatchWorm(source);
  assert.deepEqual(buildMatchWorm(source), worm);
  assert.deepEqual(source, original);
  assert.deepEqual(worm.innings[0].points[40], { ball: 40, runs: 36, wickets: 1 });
  assert.equal(formatWormOvers(299), "49.5");
  assert.equal(buildMatchWorm({ snapshotOnly: true }), null);
});

test("ODI reconstruction slows after wickets and accelerates late with wickets in hand", () => {
  let newBatter = 0;
  let settledBatter = 0;
  let middleOvers = 0;
  let lateOvers = 0;
  for (let total = 260; total < 300; total += 1) {
    const worm = buildMatchWorm(match("limited-overs", {
      user1: innings(total, 1, 300, {
        batters: [{ runs: 32, balls: 40, out: true }, { runs: total - 32, balls: 260, out: false }],
      }),
    }));
    const { points } = worm.innings[0];
    newBatter += points[50].runs - points[40].runs;
    settledBatter += points[82].runs - points[72].runs;
    middleOvers += points[180].runs - points[120].runs;
    lateOvers += points[300].runs - points[240].runs;
    assertConsistent(worm);
  }
  assert.ok(newBatter < settledBatter * 0.75);
  assert.ok(lateOvers > middleOvers * 1.5);
});

test("estimated late wickets move within their checkpoints without moving the final wicket", () => {
  const wicketBalls = new Set();
  for (let total = 270; total < 290; total += 1) {
    const worm = buildMatchWorm(match("limited-overs", {
      user1: innings(total, 2, 300, {
        batters: [
          { runs: 195, balls: 240, out: true },
          { runs: 20, balls: 24, out: true },
          { runs: total - 215, balls: 36, out: false },
        ],
      }),
      star1: innings(180, 10, 240),
    }));
    const [first, second] = worm.markers;
    assert.ok(Math.abs(first.ball - 240) <= 12);
    assert.ok(Math.abs(second.ball - 264) <= 12);
    assert.ok(first.ball < second.ball);
    assert.equal(worm.markers.at(-1).ball, 240);
    wicketBalls.add(first.ball);
    assertConsistent(worm);
  }
  assert.ok(wicketBalls.size > 3);
});

test("playback uses a fixed match budget, pauses, and lingers on a close final innings", () => {
  const first = innings(245, 8, 300);
  const close = buildMatchWorm(match("limited-overs", { user1: first, star1: innings(246, 9, 299) }));
  const easy = buildMatchWorm(match("limited-overs", { user1: first, star1: innings(246, 2, 226) }));
  for (const duration of [MATCH_PLAYBACK_MS, SERIES_PREVIEW_MS]) {
    const plans = [close, easy].map((worm) => planWormPlayback(worm, duration));
    for (const plan of plans) {
      const [first, second] = plan;
      assert.ok(second.start > first.end);
      assert.equal(wormPlaybackFrame(plan, 0).ball, 0);
      assert.equal(wormPlaybackFrame(plan, first.end + 1).closed, true);
      assert.equal(wormPlaybackFrame(plan, second.start).ball, 0);
      assert.equal(wormPlaybackFrame(plan, duration).complete, true);
    }
    const [deliberate, normal] = plans.map((plan) => {
      const final = plan.at(-1);
      const sample = wormPlaybackFrame(plan, final.start + 0.8 * (final.end - final.start));
      return sample.ball / final.innings.balls;
    });
    assert.ok(deliberate > normal);
  }
});

test("the real seeded engines agree with the reconstructed final points across many matches", () => {
  for (const [engine, squads] of [[buildSingleTestSeries, ASHES_SQUADS], [buildSingleLimitedOversMatch, WORLD_CUP_SQUADS]]) {
    const [home, away] = squads.slice(0, 2).map(({ players }) => players.slice(0, 11));
    for (let seed = 0; seed < 50; seed += 1) {
      const source = engine(home, away, { pitch: seed % 2 ? "flat" : "green" }, `worm-${seed}`).matches[0];
      const worm = buildMatchWorm(source);
      assertConsistent(worm);
      for (const entry of worm.innings) {
        const innings = source.inningsData[entry.key].batting;
        assert.equal(entry.balls, innings.balls);
        assert.equal(entry.runs, innings.total);
        assert.equal(entry.wickets, innings.wickets);
      }
    }
  }
});
