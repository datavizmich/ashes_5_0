import {
  formatWormOvers,
  planWormPlayback,
  wormMatchStatus,
  wormPlaybackFrame,
} from "../shared/match-worm.js";

const PLOT = { left: 46, right: 462, top: 24, bottom: 178 };
const WIDTH = 480;
const HEIGHT = 218;
let chartId = 0;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/gu, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function niceStep(value) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return ([1, 2, 2.5, 3, 4, 5, 10].find((step) => step * magnitude >= value) ?? 10) * magnitude;
}

function chartAxes(worm) {
  const step = Math.max(1, niceStep(worm.yMax / 3.5));
  const yMax = Math.ceil(worm.yMax / step) * step;
  const maxOvers = Math.ceil(worm.xMax / 6);
  const overStep = worm.odi ? 10 : Math.max(1, Math.ceil(niceStep(maxOvers / 5)));
  const xMax = worm.odi ? 50 : Math.ceil(maxOvers / overStep) * overStep;
  const x = (ball) => PLOT.left + ball / (xMax * 6) * (PLOT.right - PLOT.left);
  const y = (runs) => PLOT.bottom - runs / yMax * (PLOT.bottom - PLOT.top);
  return { x, y, xMax, yMax, overStep, step };
}

function chartMarkup(worm, axes, completed) {
  const { x, y, xMax, yMax, step, overStep } = axes;
  const id = `worm-clip-${++chartId}`;
  const xTicks = Array.from({ length: Math.round(xMax / overStep) + 1 }, (_, i) => i * overStep);
  const yTicks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const yGrid = yTicks.map((runs) => `
    <line class="worm-grid" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(runs)}" y2="${y(runs)}"/>
    <text x="${PLOT.left - 7}" y="${y(runs) + 4}" text-anchor="end">${runs}</text>
  `).join("");
  const xLabels = xTicks.map((over) =>
    `<text x="${x(over * 6)}" y="${PLOT.bottom + 18}" text-anchor="middle">${over}</text>`
  ).join("");
  const breaks = worm.odi ? "" : worm.innings.slice(1).map((innings, index) => `
    <g data-worm-break="${index + 1}" visibility="${completed ? "visible" : "hidden"}">
      <line class="worm-break" x1="${x(innings.x)}" x2="${x(innings.x)}" y1="${PLOT.top}" y2="${PLOT.bottom}"/>
      <text x="${x(innings.x) + 3}" y="13">Inn ${index + 2}</text>
    </g>
  `).join("");
  const target = worm.odi && worm.chase ? `
    <g data-worm-target visibility="${completed ? "visible" : "hidden"}">
      <line class="worm-target" x1="${PLOT.left}" x2="${PLOT.right}" y1="${y(worm.chase.targetRuns)}" y2="${y(worm.chase.targetRuns)}"/>
      <text class="worm-target-text" x="${PLOT.right - 3}" y="${y(worm.chase.targetRuns) - 5}" text-anchor="end">Target ${worm.chase.targetRuns}</text>
    </g>
  ` : "";
  const lines = worm.paths.map((points, side) => {
    const path = points.filter((point, index) => !index || index === points.length - 1 ||
      points[index - 1].y !== point.y || points[index + 1].y !== point.y)
      .map((point, index) => `${index ? "L" : "M"}${x(point.x).toFixed(2)} ${y(point.y).toFixed(2)}`).join("");
    return `<path class="worm-line worm-side-${side}" d="${path}" clip-path="url(#${id}-${side})"/>`;
  }).join("");
  const wickets = worm.markers.map((marker) => {
    const shape = marker.side === 0
      ? '<circle r="3.6"/>'
      : '<path d="M0 -4 L4 0 L0 4 L-4 0 Z"/>';
    return `<g class="worm-wicket worm-side-${marker.side}" data-worm-wicket transform="translate(${x(marker.x)},${y(marker.y)})" visibility="${completed ? "visible" : "hidden"}">
      ${shape}<title>${escapeHtml(worm.teams[marker.side])} · ${marker.runs}/${marker.wickets} · ${formatWormOvers(marker.ball)} overs (estimated)</title>
    </g>`;
  }).join("");
  const label = completed
    ? `Reconstructed match progression. ${worm.teams[0]} ${worm.totals[0]} runs, ${worm.teams[1]} ${worm.totals[1]} runs.`
    : "Reconstructed progression of runs and wickets";
  return `
    <svg class="worm-chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeHtml(label)}">
      <defs>${[0, 1].map((side) => `<clipPath id="${id}-${side}">
        <rect data-worm-clip x="${PLOT.left - 2}" y="0" width="${completed ? WIDTH : 0}" height="${HEIGHT}"/>
      </clipPath>`).join("")}</defs>
      <text x="3" y="13">Runs</text>
      ${yGrid}${xLabels}${breaks}${target}${lines}${wickets}
      <text x="${(PLOT.left + PLOT.right) / 2}" y="${HEIGHT - 4}" text-anchor="middle">${worm.odi ? "Overs" : "Match overs"}</text>
    </svg>
  `;
}

function sideLabel(worm, side) {
  return `<span class="worm-side-label"><span class="worm-key worm-side-${side}" aria-hidden="true"></span>${escapeHtml(worm.teams[side])}</span>`;
}

export function completedWormMarkup(worm, matchIndex) {
  return `
    <figure class="match-worm completed-worm">
      <div class="worm-legend">${sideLabel(worm, 0)}${sideLabel(worm, 1)}</div>
      ${chartMarkup(worm, chartAxes(worm), true)}
      <figcaption>Reconstructed from the scorecard.</figcaption>
      <button type="button" class="secondary worm-button" data-worm-replay="${matchIndex}">Replay match</button>
    </figure>
  `;
}

function liveScore(worm, side, frame) {
  if (!worm.innings.slice(0, frame.index + 1).some((innings) => innings.side === side)) {
    return { score: "Yet to bat", overs: "" };
  }
  const current = worm.innings[frame.index];
  const entries = worm.innings.slice(0, frame.index + 1).filter((innings) => innings.side === side);
  const score = entries.map((innings) => {
    if (innings === current && !frame.closed) return `${frame.runs}/${frame.wickets}`;
    return innings.wickets === 10 ? `${innings.runs} all out` : `${innings.runs}/${innings.wickets}${innings.declared ? "d" : ""}`;
  }).join(" & ");
  const balls = current.side === side ? Math.floor(frame.ball) : entries.at(-1).balls;
  return { score, overs: worm.odi ? `${formatWormOvers(balls)} ov` : "" };
}

export function playMatchWorm(root, worm, { title, duration, skipRemaining, onFinish }) {
  const axes = chartAxes(worm);
  const plan = planWormPlayback(worm, duration);
  root.innerHTML = `
    <div class="worm-toolbar">
      <h2>${escapeHtml(title)}</h2>
      <div class="worm-controls">
        <button class="secondary worm-button" type="button" data-worm-skip>Skip to result</button>
        ${skipRemaining ? '<button class="secondary worm-button" type="button" data-worm-skip-all>Show all results</button>' : ""}
      </div>
    </div>
    <div class="worm-scores">
      ${[0, 1].map((side) => `<div class="worm-score">
        ${sideLabel(worm, side)}
        <strong data-worm-score></strong>
        ${worm.odi ? '<span data-worm-overs></span>' : ""}
      </div>`).join("")}
    </div>
    <p class="worm-status" data-worm-status></p>
    ${chartMarkup(worm, axes, false)}
    <p class="worm-caption">Progression reconstructed from the scorecard.</p>
  `;
  const skip = root.querySelector("[data-worm-skip]");
  const skipAll = root.querySelector("[data-worm-skip-all]");
  const scoreNodes = root.querySelectorAll("[data-worm-score]");
  const overNodes = root.querySelectorAll("[data-worm-overs]");
  const clips = root.querySelectorAll("[data-worm-clip]");
  const breaks = root.querySelectorAll("[data-worm-break]");
  const markers = root.querySelectorAll("[data-worm-wicket]");
  const target = root.querySelector("[data-worm-target]");
  const status = root.querySelector("[data-worm-status]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  let stopped = false;
  let start;
  let lastMarker = -1;
  let emphasisUntil = 0;

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function render(frame, time) {
    const innings = worm.innings[frame.index];
    [0, 1].forEach((side) => {
      const { score, overs } = liveScore(worm, side, frame);
      setText(scoreNodes[side], score);
      setText(overNodes[side], overs || "\u00a0");
      const ball = worm.odi
        ? (side === innings.side ? frame.ball : worm.innings.slice(0, frame.index).find((entry) => entry.side === side)?.balls ?? 0)
        : innings.x + frame.ball;
      clips[side].setAttribute("width", String(axes.x(ball) - PLOT.left + 2));
    });
    breaks.forEach((node, index) => node.setAttribute("visibility", index < frame.index ? "visible" : "hidden"));
    const chaseVisible = frame.index > 0 || frame.closed;
    target?.setAttribute("visibility", chaseVisible ? "visible" : "hidden");
    worm.markers.forEach((marker, index) => {
      const visible = marker.index < frame.index || (marker.index === frame.index && marker.ball <= frame.ball);
      if (visible && index > lastMarker) {
        markers[lastMarker]?.classList.remove("worm-wicket-new");
        lastMarker = index;
        emphasisUntil = time + 215;
        markers[index].setAttribute("visibility", "visible");
        markers[index].classList.add("worm-wicket-new");
      }
    });
    if (time > emphasisUntil) markers[lastMarker]?.classList.remove("worm-wicket-new");
    setText(status, `${!worm.odi && !frame.complete ? `Innings ${frame.index + 1} · ` : ""}${wormMatchStatus(worm, frame)}`);
  }

  function cancel() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    skip.removeEventListener("click", finish);
    skipAll?.removeEventListener("click", finishAll);
    motion.removeEventListener("change", onMotionChange);
  }

  function finish() {
    if (stopped) return;
    cancel();
    onFinish(false);
  }

  function finishAll() {
    if (stopped) return;
    cancel();
    onFinish(true);
  }

  function onMotionChange(event) {
    if (event.matches) finish();
  }

  function tick(time) {
    if (stopped) return;
    start ??= time;
    const frame = wormPlaybackFrame(plan, time - start);
    render(frame, time);
    if (frame.complete) finish();
    else raf = requestAnimationFrame(tick);
  }

  skip.addEventListener("click", finish);
  skipAll?.addEventListener("click", finishAll);
  motion.addEventListener("change", onMotionChange);
  render(wormPlaybackFrame(plan, 0), 0);
  raf = requestAnimationFrame(tick);
  return { cancel, focus: () => skip.focus({ preventScroll: true }) };
}


export function drawShareWorm(ctx, worm, { left, top, width, height, worldCup }) {
  const axes = chartAxes(worm);
  const colors = worldCup ? ["#194c86", "#8a4a21"] : ["#825300", "#275469"];
  const x = ball => left + 57 + (axes.x(ball) - PLOT.left) / (PLOT.right - PLOT.left) * (width - 84);
  const y = runs => top + height - 54 - runs / axes.yMax * (height - 117);
  ctx.font = "700 21px Inter, system-ui";
  colors.forEach((color, side) => {
    ctx.fillStyle = color;
    ctx.fillText(`${side ? "Opposition" : "Your XI"} · ${worm.totals[side]}`, left + 57 + side * width / 2, top + 19);
  });
  ctx.font = "18px Inter, system-ui";
  ctx.fillStyle = "#42564f";
  ctx.fillText(worm.odi ? "Overs" : "Match overs", left + width / 2 - 49, top + height - 8);
  ctx.strokeStyle = "#c9cec4";
  ctx.lineWidth = 1;
  for (let runs = 0; runs <= axes.yMax; runs += axes.step) {
    ctx.fillText(String(runs), left, y(runs) + 5);
    ctx.beginPath();
    ctx.moveTo(x(0), y(runs));
    ctx.lineTo(x(axes.xMax * 6), y(runs));
    ctx.stroke();
  }
  for (let over = 0; over <= axes.xMax; over += axes.overStep) {
    ctx.fillText(String(over), x(over * 6) - 10, y(0) + 25);
  }
  if (!worm.odi) {
    worm.innings.slice(1).forEach((innings, index) => {
      ctx.fillText(`Inn ${index + 2}`, x(innings.x) + 4, y(axes.yMax) - 8);
      ctx.beginPath();
      ctx.moveTo(x(innings.x), y(axes.yMax));
      ctx.lineTo(x(innings.x), y(0));
      ctx.stroke();
    });
  }
  worm.paths.forEach((points, side) => {
    ctx.strokeStyle = colors[side];
    ctx.lineWidth = 3;
    ctx.beginPath();
    points.forEach((point, index) => index ? ctx.lineTo(x(point.x), y(point.y)) : ctx.moveTo(x(point.x), y(point.y)));
    ctx.stroke();
  });
  worm.markers.forEach(marker => {
    ctx.fillStyle = colors[marker.side];
    ctx.beginPath();
    ctx.arc(x(marker.x), y(marker.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}
