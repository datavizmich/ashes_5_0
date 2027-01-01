import { createSeededRandom } from "./seeded-random.js";

const TEST_ORDER = ["user1", "star1", "user2", "star2"];
const ODI_ORDER = ["user1", "star1"];
const ODI_BALLS = 300;
export const MATCH_PLAYBACK_MS = 11_000;
export const SERIES_PREVIEW_MS = 3_600;

export function formatWormOvers(balls) {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function count(value) {
  return Number.isInteger(value) && value >= 0 ? value : 0;
}

function sideFor(key) {
  return key.startsWith("user") ? 0 : 1;
}

function inningsOrder(match, odi) {
  const standard = odi ? ODI_ORDER : TEST_ORDER;
  const specified = Array.isArray(match.inningsOrder) ? match.inningsOrder : [];
  return [...new Set([...specified, ...standard])].filter((key) => standard.includes(key));
}

function scoringSpells(balls, odi, random) {
  const minimumLength = odi ? 14 : 26;
  const pace = new Float64Array(balls);
  for (let start = 0; start < balls;) {
    const end = Math.min(balls, start + minimumLength + Math.floor(random() * minimumLength * 1.5));
    pace.fill(0.45 + random() * 1.5, start, end);
    start = end;
  }
  return pace;
}

function lateAttack(ball, wickets, { odi, inningsLimit }) {
  if (!inningsLimit) return 0;
  const window = odi ? 96 : 180;
  const timePressure = Math.min(1, Math.max(0, 1 - (inningsLimit - ball) / window));
  const wicketsInHand = Math.max(0, Math.min(1, (7 - wickets) / 4));
  return timePressure ** 1.2 * wicketsInHand * (odi ? 1.5 : 1.15);
}

// Scorecards give the order and count of wickets, but their exact deliveries are
// estimated. In late attacking phases, favor faster passages near the usual anchor.
function adjustWicketTiming(anchors, pace, phase, random) {
  for (let index = 1; index < anchors.length - 1; index += 1) {
    const previous = anchors[index - 1];
    const anchor = anchors[index];
    const next = anchors[index + 1];
    const expected = anchor.ball;
    const radius = Math.min(phase.odi ? 12 : 24, Math.floor((next.ball - previous.ball) / 5));
    if (anchor.wickets === previous.wickets || radius < 2 ||
        lateAttack(expected + radius, previous.wickets, phase) < 0.32) continue;

    const first = Math.max(previous.ball + 1, expected - radius);
    const last = Math.min(next.ball - 1, expected + radius);
    const weights = Array.from({ length: last - first + 1 }, (_, offset) => {
      const ball = first + offset;
      const proximity = 1 - Math.abs(ball - expected) / (radius + 1);
      return proximity * (0.5 + pace[ball - 1] ** 1.7) * (1 + 1.5 * lateAttack(ball, previous.wickets, phase));
    });
    let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
    const offset = weights.findIndex(weight => (draw -= weight) < 0);
    anchor.ball = offset === -1 ? last : first + offset;
  }
}

function scoringWeight(ball, lastWicketBall, wickets, pace, phase, random) {
  const settlingBalls = phase.odi ? 11 : 22;
  const settled = 0.36 + 0.64 * Math.min(1, (ball - lastWicketBall) / settlingBalls);
  const attack = lateAttack(ball, wickets, phase);
  const delivery = random();
  const opportunity = delivery < 0.44 ? 0.025 : delivery < 0.83 ? 0.7 : 2.4 + delivery;
  return settled * (1 + attack) * pace[ball - 1] * opportunity;
}

// The engines supply batter aggregates. Reconstruct the changes in pace around
// those checkpoints while keeping the final runs, deliveries and wickets exact.
function reconstructInnings(batting, target, phase, random) {
  const balls = batting.balls;
  const runs = batting.total;
  const wickets = batting.wickets;
  const batters = (batting.batters ?? []).filter((batter) => !batter.dnb && count(batter.balls));
  const face = batters.reduce((sum, batter) => sum + batter.balls, 0);
  const batterRuns = batters.reduce((sum, batter) => sum + count(batter.runs), 0);
  const extras = Math.max(0, runs - batterRuns);
  const anchored = batters.length <= balls && face > 0 && batterRuns <= runs &&
    batters.filter((batter) => batter.out).length === wickets;
  const anchors = [{ ball: 0, runs: 0, wickets: 0 }];
  const wonChase = target !== null && runs >= target;

  if (anchored) {
    let faced = 0;
    let scored = 0;
    let lost = 0;
    batters.forEach((batter, index) => {
      faced += batter.balls;
      scored += count(batter.runs);
      lost += Number(Boolean(batter.out));
      const last = index === batters.length - 1;
      const ball = last ? balls : Math.min(balls - (batters.length - index - 1),
        Math.max(anchors.at(-1).ball + 1, Math.round(faced / face * balls)));
      const total = last ? runs : scored + Math.floor(extras * ball / balls);
      anchors.push({
        ball,
        runs: wonChase && !last ? Math.min(total, target - 1) : total,
        wickets: lost,
      });
    });
  } else {
    // Older or partial scorecards can still provide the exact innings endpoint.
    for (let lost = 1; lost <= Math.min(wickets, balls); lost += 1) {
      const ball = lost === 10 ? balls : Math.max(lost, Math.floor(lost * balls / (wickets + 1)));
      const estimated = Math.floor(runs * ball / balls);
      anchors.push({ ball, runs: wonChase && ball < balls ? Math.min(estimated, target - 1) : estimated, wickets: lost });
    }
    if (anchors.at(-1).ball === balls) {
      anchors[anchors.length - 1] = { ball: balls, runs, wickets };
    } else {
      anchors.push({ ball: balls, runs, wickets });
    }
  }

  const pace = scoringSpells(balls, phase.odi, random);
  adjustWicketTiming(anchors, pace, phase, random);
  const points = [anchors[0]];
  let lastWicketBall = 0;
  for (let index = 1; index < anchors.length; index += 1) {
    const start = anchors[index - 1];
    const end = anchors[index];
    if (start.wickets > (anchors[index - 2]?.wickets ?? 0)) lastWicketBall = start.ball;

    const finish = end.ball === balls && wonChase;
    const deliveries = end.ball - start.ball - Number(finish);
    const lastRun = finish ? Math.min(target - 1, Math.max(start.runs, runs - 4)) : end.runs;
    const runsToAssign = lastRun - start.runs;
    const weights = Array.from({ length: deliveries }, (_, offset) => {
      const ball = start.ball + offset + 1;
      if (ball === end.ball && end.wickets > start.wickets) return 0.025;
      return scoringWeight(ball, lastWicketBall, start.wickets, pace, phase, random);
    });
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    // Keep ordinary jumps to at most a boundary. Legacy scorecard checkpoints
    // can occasionally require a larger jump to reconcile their aggregates.
    const maxRunsPerBall = Math.max(6, Math.ceil(runsToAssign / Math.max(1, deliveries)));
    let weightSoFar = 0;
    let assigned = start.runs;
    weights.forEach((weight, offset) => {
      weightSoFar += weight;
      const remaining = deliveries - offset - 1;
      const desired = Math.min(lastRun, start.runs + Math.floor(runsToAssign * weightSoFar / totalWeight));
      assigned = Math.max(assigned, lastRun - remaining * maxRunsPerBall, Math.min(desired, assigned + maxRunsPerBall));
      points.push({
        ball: start.ball + offset + 1,
        runs: assigned,
        wickets: remaining === 0 && !finish ? end.wickets : start.wickets,
      });
    });
    if (finish) points.push(end);
  }
  return points;
}

export function buildMatchWorm(match, teams = ["Your XI", "Opposition XI"]) {
  if (!match?.inningsData || match.snapshotOnly) return null;
  const odi = match.format === "limited-overs";
  const order = inningsOrder(match, odi).filter((key) => {
    const batting = match.inningsData[key]?.batting;
    return batting && !batting.didNotBat && count(batting.balls) > 0;
  });
  if (!order.length) return null;

  const totals = [0, 0];
  const paths = [[], []];
  const markers = [];
  let matchBalls = 0;
  const innings = order.map((key, index) => {
    const batting = match.inningsData[key].batting;
    const side = sideFor(key);
    const x = odi ? 0 : matchBalls;
    const base = totals[side];
    const targetRuns = index === (odi ? 1 : 3) ? Math.max(1, totals[1 - side] - base + 1) : null;
    const random = createSeededRandom(JSON.stringify([
      key, batting.total, batting.wickets, batting.balls,
      (batting.batters ?? []).map(({ runs, balls, out }) => [runs, balls, Boolean(out)]),
    ]));
    const inningsLimit = odi ? ODI_BALLS
      : batting.declared ? batting.balls
      : targetRuns !== null ? Math.max(0, count(match.ballLimit) - x) : 0;
    const points = reconstructInnings(batting, targetRuns, { odi, inningsLimit }, random);
    points.forEach((point, pointIndex) => {
      if (targetRuns !== null && point.ball === batting.balls && point.runs >= targetRuns) {
        paths[side].push({ x: x + point.ball, y: base + points[pointIndex - 1].runs });
      }
      paths[side].push({ x: x + point.ball, y: base + point.runs });
      if (pointIndex && point.wickets > points[pointIndex - 1].wickets) {
        markers.push({ side, index, ball: point.ball, wickets: point.wickets, runs: point.runs, x: x + point.ball, y: base + point.runs });
      }
    });
    matchBalls += batting.balls;
    if (!odi) {
      if (!paths[1 - side].length) paths[1 - side].push({ x: 0, y: 0 });
      paths[1 - side].push({ x: matchBalls, y: totals[1 - side] });
    }
    totals[side] += batting.total;
    return {
      key, side, x, base, points, targetRuns,
      balls: batting.balls, runs: batting.total, wickets: batting.wickets,
      declared: Boolean(batting.declared), lead: totals[0] - totals[1],
    };
  });
  const chase = innings.find((entry) => entry.targetRuns !== null);
  return {
    odi, teams, paths, markers, chase, innings, totals,
    ballLimit: odi ? ODI_BALLS : count(match.ballLimit),
    xMax: odi ? ODI_BALLS : matchBalls,
    yMax: Math.max(1, ...totals, chase ? chase.base + chase.targetRuns : 0),
  };
}

export function planWormPlayback(worm, duration = MATCH_PLAYBACK_MS) {
  const pause = duration <= SERIES_PREVIEW_MS ? 185 : 550;
  const available = duration - pause * (worm.innings.length - 1);
  const weights = worm.innings.map((innings) => Math.sqrt(innings.balls));
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  const last = worm.innings.at(-1);
  const margin = last.targetRuns === null ? Infinity : Math.abs(last.targetRuns - last.runs);
  const shortOfTime = worm.ballLimit > 0 && worm.ballLimit - last.x - last.balls <= (worm.odi ? 18 : 45);
  const close = margin <= (worm.odi ? 18 : 28) &&
    (last.runs < last.targetRuns || last.wickets >= 7 || shortOfTime);
  let start = 0;
  return worm.innings.map((innings, index) => {
    const length = available * (0.48 / worm.innings.length + 0.52 * weights[index] / weightSum);
    const end = start + length;
    const entry = { start, end, innings, close: close && innings === last };
    start = end + pause;
    return entry;
  });
}

export function wormPlaybackFrame(plan, elapsed) {
  const index = plan.findIndex((entry, index) => index === plan.length - 1 || elapsed < plan[index + 1].start);
  const { start, end, innings, close } = plan[index];
  const share = end - elapsed < 0.001 ? 1 : Math.max(0, (elapsed - start) / (end - start));
  // Give the final tenth of a close chase about a quarter of its playback.
  const progress = !close ? share : share < 0.74 ? share / 0.74 * 0.90 : 0.90 + (share - 0.74) / 0.26 * 0.10;
  const ball = share === 1 ? innings.balls : innings.balls * progress;
  const point = innings.points[Math.floor(ball)];
  const next = innings.points[Math.ceil(ball)];
  const winningBall = innings.targetRuns !== null && next.runs >= innings.targetRuns;
  const runs = winningBall ? point.runs : Math.floor(point.runs + (next.runs - point.runs) * (ball % 1));
  return { index, ball, runs, wickets: point.wickets, closed: share === 1, complete: index === plan.length - 1 && share === 1 };
}

function leadStatus(worm, difference) {
  if (!difference) return "Scores level";
  const label = worm.teams[difference > 0 ? 0 : 1];
  const runs = Math.abs(difference);
  return `${label} lead by ${runs} ${runs === 1 ? "run" : "runs"}`;
}

export function wormMatchStatus(worm, frame) {
  const current = worm.innings[frame.index];
  if (frame.complete) return "Match complete";
  const target = frame.closed ? worm.innings[frame.index + 1]?.targetRuns : current.targetRuns;
  if (frame.closed && target != null) {
    return `${current.declared ? "Declared · " : ""}Target ${target}`;
  }
  const balls = Math.floor(frame.ball);
  if (target != null) {
    const needed = Math.max(0, target - frame.runs);
    const runs = `${needed} ${needed === 1 ? "run" : "runs"}`;
    if (worm.odi) {
      const remaining = worm.ballLimit - balls;
      return `${worm.teams[current.side]} need ${runs} from ${remaining} ${remaining === 1 ? "ball" : "balls"}`;
    }
    const wickets = 10 - frame.wickets;
    const remaining = worm.ballLimit - current.x - balls;
    if (worm.ballLimit && remaining <= 180) return `${worm.teams[current.side]} need ${runs} · ${formatWormOvers(remaining)} ov left`;
    return `${worm.teams[current.side]} need ${runs} · ${wickets} ${wickets === 1 ? "wicket" : "wickets"} left`;
  }
  if (frame.index === 0) return frame.closed ? "Innings break" : `${worm.teams[current.side]} batting`;
  const prior = worm.innings[frame.index - 1].lead;
  const difference = prior + (current.side === 0 ? frame.runs : -frame.runs);
  const remaining = worm.ballLimit - current.x - balls;
  if (worm.ballLimit && remaining <= 180) return `${leadStatus(worm, difference)} · ${formatWormOvers(remaining)} ov left`;
  return leadStatus(worm, difference);
}
