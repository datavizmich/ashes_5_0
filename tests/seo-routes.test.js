import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { onRequest as canonicalRedirect } from "../functions/_middleware.js";
import { onRequestGet as aboutRoute } from "../functions/about.js";
import { onRequestGet as ashesRoute } from "../functions/ashes.js";
import { onRequestGet as challengeLandingRoute } from "../functions/challenge.js";
import { onRequestGet as shortChallengeRoute } from "../functions/c/[id].js";
import { onRequestGet as quizRoute } from "../functions/cricket-quiz.js";
import { onRequestGet as quizArchiveRoute } from "../functions/cricket-quiz/archive.js";
import { onRequestGet as dailyRoute } from "../functions/daily.js";
import { onRequestGet as feedbackRoute } from "../functions/feedback.js";
import { onRequestGet as homeRoute } from "../functions/index.js";
import { onRequestGet as leaderboardRoute } from "../functions/leaderboard.js";
import { onRequestGet as methodologyRoute } from "../functions/methodology.js";
import { onRequestGet as shortResultRoute } from "../functions/r/[id].js";
import { onRequestGet as worldCupRoute } from "../functions/world-cup.js";
import { onRequestGet as worldCupDailyRoute } from "../functions/world-cup/daily.js";
import { onRequestGet as worldCupLeaderboardRoute } from "../functions/world-cup/leaderboard.js";
import { onRequestGet as howToPlayRoute } from "../functions/how-to-play.js";
import {
  PUBLIC_PAGE_DEFS,
  allIndexablePublicPages,
  canonicalUrlForPageKey,
} from "../site/shared/public-pages.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SITE_INDEX_HTML = readFileSync(join(__dirname, "..", "site", "index.html"), "utf8");
const SITE_SITEMAP = readFileSync(join(__dirname, "..", "site", "sitemap.xml"), "utf8");
const SITE_ROBOTS = readFileSync(join(__dirname, "..", "site", "robots.txt"), "utf8");

const ROUTE_HANDLERS = {
  home: homeRoute,
  ashes: ashesRoute,
  daily: dailyRoute,
  cricketQuiz: quizRoute,
  cricketQuizArchive: quizArchiveRoute,
  challenge: challengeLandingRoute,
  leaderboard: leaderboardRoute,
  worldCupDaily: worldCupDailyRoute,
  worldCupLeaderboard: worldCupLeaderboardRoute,
  howToPlay: howToPlayRoute,
  about: aboutRoute,
  feedback: feedbackRoute,
  worldCup: worldCupRoute,
};

function buildAssetsBinding() {
  return {
    async fetch() {
      return new Response(SITE_INDEX_HTML, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
        },
      });
    },
  };
}

function buildNullDb() {
  return {
    prepare() {
      return {
        bind() {
          return this;
        },
        async first() {
          return null;
        },
      };
    },
  };
}

function createContext(pathname, { params = {}, db = null } = {}) {
  return {
    params,
    request: new Request(`https://ashes-5-0.co.uk${pathname}`),
    env: {
      ASSETS: buildAssetsBinding(),
      DB: db,
    },
  };
}

async function renderRoute(handler, pathname, options = {}) {
  const response = await handler(createContext(pathname, options));
  const html = await response.text();
  return { response, html };
}

function stripTags(value) {
  return String(value ?? "")
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function extractTitle(html) {
  return html.match(/<title>([\s\S]*?)<\/title>/iu)?.[1]?.replaceAll("&amp;", "&") ?? "";
}

function extractMeta(html, attribute, key) {
  const pattern = new RegExp(
    `<meta\\s+${attribute}="${key}"\\s+content="([^"]*)"\\s*/?>`,
    "iu",
  );
  return html.match(pattern)?.[1]?.replaceAll("&amp;", "&") ?? "";
}

function extractCanonical(html) {
  return html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/iu)?.[1] ?? "";
}

function countH1(html) {
  return (html.match(/<h1\b/giu) ?? []).length;
}

function extractH1Text(html) {
  return stripTags(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/iu)?.[1] ?? "");
}

function extractPrimaryNavHtml(html) {
  return html.match(/<nav class="site-nav"[\s\S]*?<\/nav>/iu)?.[0] ?? "";
}

function extractTopbarHomeHeaders(html) {
  return html.match(/<header class="topbar topbar-home"[\s\S]*?<\/header>/giu) ?? [];
}

test("every intended public route returns successfully with unique metadata and one H1", async () => {
  const seenTitles = new Set();
  const seenDescriptions = new Set();

  for (const page of allIndexablePublicPages()) {
    const handler = ROUTE_HANDLERS[page.key];
    assert.ok(handler, `Missing handler for ${page.key}.`);

    const { response, html } = await renderRoute(handler, page.path);
    assert.equal(response.status, 200, `${page.path} should return HTTP 200.`);
    assert.equal(extractTitle(html), page.title);
    assert.equal(extractMeta(html, "name", "description"), page.description);
    assert.equal(extractCanonical(html), page.canonical);
    assert.equal(extractMeta(html, "property", "og:url"), page.canonical);
    assert.equal(extractMeta(html, "name", "twitter:url"), page.canonical);
    assert.equal(countH1(html), 1, `${page.path} should contain exactly one H1.`);
    assert.equal(extractMeta(html, "name", "robots"), "index, follow");
    assert.equal(extractMeta(html, "property", "og:title"), page.title);
    assert.equal(extractMeta(html, "property", "og:description"), page.description);
    assert.equal(extractMeta(html, "name", "twitter:title"), page.title);
    assert.equal(extractMeta(html, "name", "twitter:description"), page.description);

    assert.ok(!seenTitles.has(page.title), `Duplicate title found: ${page.title}`);
    assert.ok(!seenDescriptions.has(page.description), `Duplicate description found: ${page.description}`);
    seenTitles.add(page.title);
    seenDescriptions.add(page.description);
  }
});

test("homepage exposes both daily games before full drafts with crawlable navigation", async () => {
  const { html } = await renderRoute(homeRoute, "/");
  const primaryNav = extractPrimaryNavHtml(html);

  assert.equal(extractH1Text(html), "Daily cricket challenges");
  assert.doesNotMatch(primaryNav, /\shidden(?:=|>|\s)/u);
  assert.match(primaryNav, /href="\/#draft-modes"/u);
  assert.match(primaryNav, /href="\/daily"/u);
  assert.match(primaryNav, /href="\/world-cup\/daily"/u);
  assert.match(primaryNav, /href="\/leaderboard"/u);
  assert.match(primaryNav, /href="\/how-to-play"/u);
  assert.match(primaryNav, /href="\/"/u);
  assert.match(html, /data-home-primary-cta/u);
  assert.match(html, /href="\/daily"[^>]*data-home-primary-cta/u);
  assert.match(html, /href="\/world-cup\/daily"[^>]*data-home-secondary-cta/u);
  assert.match(html, /Free to play/u);
  assert.match(html, /No account required/u);
  assert.match(html, /New challenge every day/u);
  assert.match(html, /Daily Challenge/u);
  assert.match(html, /Classic Draft/u);
  assert.match(html, /Memory Draft/u);
  assert.match(html, /Challenge a Friend/u);
  assert.match(html, /World Cup Full Draft/u);

  for (const href of [
    "/ashes",
    "/daily",
    "/challenge",
    "/leaderboard",
    "/world-cup",
    "/how-to-play",
    "/about",
    "/feedback",
  ]) {
    assert.match(html, new RegExp(`href="${href}"`, "u"));
  }
});

test("secondary routes expose only one visible home control at the top", async () => {
  const { html } = await renderRoute(dailyRoute, "/daily");
  const primaryNav = extractPrimaryNavHtml(html);
  const topbars = extractTopbarHomeHeaders(html);

  assert.doesNotMatch(primaryNav, /\shidden(?:=|>|\s)/u);
  assert.equal(topbars.length, 2);
  for (const topbar of topbars) {
    assert.match(topbar, /\shidden(?:=|>|\s)/u);
  }
});

test("current homepage assets are versioned and daily routes retain bootstrap data", async () => {
  const home = await renderRoute(homeRoute, "/");
  assert.match(home.html, /src="\/ui\/public-page\.js\?v=[^"]+"/u);
  assert.doesNotMatch(home.html, /src="\/app\.js/u);
  for (const [handler, path] of [[aboutRoute, "/about"], [howToPlayRoute, "/how-to-play"], [feedbackRoute, "/feedback"]]) {
    const { html } = await renderRoute(handler, path);
    assert.match(html, /src="\/ui\/public-page\.js/u);
    assert.match(html, /data-home-squads-label>Ashes squads</u);
    assert.doesNotMatch(html, /src="\/app\.js/u);
  }
  for (const param of ["c", "challenge", "r"]) {
    const legacy = await renderRoute(homeRoute, `/?${param}=saved-game`);
    assert.match(legacy.html, /src="\/app\.js\?v=[^"]+"/u);
  }
  assert.match(home.html, /href="\/styles\.css\?v=[^"]+"/u);
  assert.doesNotMatch(home.html, /00:00 UTC/u);
  assert.match(home.html, /data-recent-record="ashes"/u);
  assert.match(home.html, /data-recent-record="worldcup"/u);
  const daily = await renderRoute(dailyRoute, "/daily");
  assert.match(daily.html, /window\.__ASHES_BOOTSTRAP__=/u);
  assert.ok(daily.html.indexOf('window.__ASHES_BOOTSTRAP__=') < daily.html.indexOf('<script type="module"'));
});

test("daily route includes stable explanatory content and is not framed as a five-Test mode", async () => {
  const { html } = await renderRoute(dailyRoute, "/daily");

  assert.equal(extractTitle(html), PUBLIC_PAGE_DEFS.daily.title);
  assert.match(html, /7 players are already locked into your XI\./u);
  assert.match(html, /4 historic squads appear one at a time\./u);
  assert.match(html, /Your first ranked attempt is the entry that counts/u);
  assert.doesNotMatch(extractMeta(html, "name", "description"), /five-Test/u);
});

test("challenge landing explains the friend flow in initial HTML", async () => {
  const { html } = await renderRoute(challengeLandingRoute, "/challenge");

  assert.equal(extractTitle(html), PUBLIC_PAGE_DEFS.challenge.title);
  assert.equal(extractH1Text(html), "Challenge a Friend");
  assert.match(html, /data-challenge-mode/u);
  assert.match(html, /<option value="classic">Classic<\/option>/u);
  assert.match(html, /<option value="memory">Memory<\/option>/u);
  assert.match(html, /1\. Build your XI/u);
  assert.match(html, /2\. Send the link/u);
  assert.match(html, /3\. Your friend drafts and plays/u);
  assert.match(html, /4\. See who wins/u);
});

test("world cup route keeps world-cup-specific metadata and heading language", async () => {
  const { html } = await renderRoute(worldCupRoute, "/world-cup");

  assert.equal(extractTitle(html), PUBLIC_PAGE_DEFS.worldCup.title);
  assert.equal(extractH1Text(html), "Build your World Cup XI");
  assert.equal(extractMeta(html, "name", "description"), PUBLIC_PAGE_DEFS.worldCup.description);
  assert.match(html, /World Cup daily/u);
  assert.match(html, /World Cup community picks/u);
  assert.doesNotMatch(extractMeta(html, "name", "description"), /whitewash|Ashes squad|England and Australia/u);
});

test("world cup daily route includes stable explanatory content and ODI language", async () => {
  const { html } = await renderRoute(worldCupDailyRoute, "/world-cup/daily");

  assert.equal(extractTitle(html), PUBLIC_PAGE_DEFS.worldCupDaily.title);
  assert.equal(extractH1Text(html), "World Cup Daily");
  assert.match(html, /4 historic World Cup squads appear one at a time\./u);
  assert.match(html, /One ODI decides it/u);
  assert.match(html, /href="\/daily"/u);
  assert.doesNotMatch(extractMeta(html, "name", "description"), /one Test|five-Test/u);
});

test("how-to-play and about routes expose stable crawler-facing sections", async () => {
  const howToPlay = await renderRoute(howToPlayRoute, "/how-to-play");
  assert.match(howToPlay.html, /Classic Draft/u);
  assert.match(howToPlay.html, /Memory Draft/u);
  assert.match(howToPlay.html, /Daily Ashes Challenge/u);
  assert.match(howToPlay.html, /Challenge a Friend/u);
  assert.match(howToPlay.html, /World Cup mode/u);
  assert.match(howToPlay.html, /Community picks/u);

  const about = await renderRoute(aboutRoute, "/about");
  const aboutActions = about.html.match(/<div[^>]*data-about-actions[^>]*>[\s\S]*?<\/div>/u)?.[0];
  assert.ok(aboutActions);
  assert.doesNotMatch(aboutActions, /\bhidden\b/u);
  assert.match(aboutActions, /href="\/ashes">Play the Ashes draft<\/a>/u);
  assert.match(aboutActions, /href="\/daily">Play today’s challenge<\/a>/u);
  assert.match(about.html, /data-home-primary-cta/u);
  assert.match(about.html, /data-home-secondary-cta/u);
  assert.match(about.html, /What is Ashes 5-0\?/u);
  assert.match(about.html, /Game Modes/u);
  assert.match(about.html, /Simulations and Ratings/u);
  assert.match(about.html, /Other Projects/u);
  assert.match(about.html, /datavizmich/u);
  assert.match(about.html, /Feedback/u);
});

test("feedback route exposes stable crawler-facing sections", async () => {
  const feedback = await renderRoute(feedbackRoute, "/feedback");
  assert.match(feedback.html, /Report a bug or suggest an improvement/u);
  assert.match(feedback.html, /Gameplay bugs/u);
});

test("retired methodology page redirects to About and is absent from public links and sitemap", async () => {
  const { response } = await renderRoute(methodologyRoute, "/methodology");
  assert.equal(response.status, 301);
  assert.equal(new URL(response.headers.get("location")).pathname, "/about");
  assert.doesNotMatch(SITE_SITEMAP, /\/methodology/u);
  for (const handler of [homeRoute, aboutRoute]) {
    const { html } = await renderRoute(handler, handler === homeRoute ? "/" : "/about");
    assert.doesNotMatch(html, /href="\/methodology"/u);
  }
});

test("leaderboard route uses neutral loading content instead of zero placeholders", async () => {
  const { html } = await renderRoute(leaderboardRoute, "/leaderboard");

  assert.match(html, /Loading picks…/u);
  assert.doesNotMatch(html, />0<\/strong>/u);
  assert.match(html, /href="\/leaderboard" data-leaderboard-ashes aria-current="page"/u);
  assert.match(html, /href="\/world-cup\/leaderboard" data-leaderboard-worldcup>World Cup/u);
});

test("world cup leaderboard route uses world-cup-specific heading language", async () => {
  const { html } = await renderRoute(worldCupLeaderboardRoute, "/world-cup/leaderboard");

  assert.equal(extractTitle(html), PUBLIC_PAGE_DEFS.worldCupLeaderboard.title);
  assert.equal(extractH1Text(html), "Most-picked World Cup players");
  assert.match(html, /Community Picks/u);
  assert.match(html, /Loading picks…/u);
  assert.doesNotMatch(html, /Ashes players appear most often/u);
  assert.match(html, /href="\/leaderboard" data-leaderboard-ashes>Ashes/u);
  assert.match(html, /href="\/world-cup\/leaderboard" data-leaderboard-worldcup aria-current="page"/u);
});

test("Community Picks in the primary menu leads to the World Cup rankings on World Cup routes", async () => {
  for (const key of ["worldCup", "worldCupDaily", "worldCupLeaderboard"]) {
    const { html } = await renderRoute(ROUTE_HANDLERS[key], PUBLIC_PAGE_DEFS[key].path);
    assert.match(extractPrimaryNavHtml(html), /href="\/world-cup\/leaderboard" data-nav-link="leaderboard"/u);
  }
});

test("robots.txt allows crawling and points at the canonical sitemap", () => {
  assert.match(SITE_ROBOTS, /User-agent:\s*\*/u);
  assert.match(SITE_ROBOTS, /Allow:\s*\/\s*/u);
  assert.match(SITE_ROBOTS, /Sitemap:\s*https:\/\/ashes-5-0\.co\.uk\/sitemap\.xml/u);
  assert.doesNotMatch(SITE_ROBOTS, /Disallow:\s*\/(?!\s*$)/u);
});

test("sitemap contains each canonical public page exactly once and excludes non-indexable URLs", () => {
  const locEntries = [...SITE_SITEMAP.matchAll(/<loc>([^<]+)<\/loc>/gu)].map((match) => match[1]);

  for (const page of allIndexablePublicPages()) {
    const exactLoc = `<loc>${page.canonical}</loc>`;
    const matches = SITE_SITEMAP.match(new RegExp(exactLoc.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "gu")) ?? [];
    assert.equal(matches.length, 1, `${page.canonical} should appear exactly once in the sitemap.`);
  }

  assert.ok(locEntries.every((loc) => !loc.startsWith("http://")));
  assert.ok(locEntries.every((loc) => !loc.startsWith("https://www.")));
  assert.ok(locEntries.every((loc) => !/\/api\//u.test(loc)));
  assert.ok(locEntries.every((loc) => !/\/c\//u.test(loc)));
  assert.ok(locEntries.every((loc) => !/\/r\//u.test(loc)));
});

test("generated challenge and result pages remain noindex, follow", async () => {
  const challenge = await renderRoute(shortChallengeRoute, "/c/test-link", {
    params: { id: "test-link" },
    db: buildNullDb(),
  });
  assert.equal(challenge.response.status, 404);
  assert.equal(extractMeta(challenge.html, "name", "robots"), "noindex, follow");
  assert.equal(challenge.response.headers.get("x-robots-tag"), "noindex, follow");

  const result = await renderRoute(shortResultRoute, "/r/test-result", {
    params: { id: "test-result" },
    db: buildNullDb(),
  });
  assert.equal(result.response.status, 404);
  assert.equal(extractMeta(result.html, "name", "robots"), "noindex, follow");
  assert.equal(result.response.headers.get("x-robots-tag"), "noindex, follow");
});

test("public page canonicals use the canonical HTTPS non-www hostname", () => {
  for (const pageKey of Object.keys(PUBLIC_PAGE_DEFS)) {
    const canonical = canonicalUrlForPageKey(pageKey);
    assert.match(canonical, /^https:\/\/ashes-5-0\.co\.uk\//u);
    assert.doesNotMatch(canonical, /www\./u);
  }
});

test("production aliases permanently redirect to the canonical origin with the same path and query", () => {
  const path = "/ashes?mode=memory&name=First%20XI&pick=1&pick=2";
  const origins = [
    "http://www.ashes-5-0.co.uk",
    "https://www.ashes-5-0.co.uk",
    "https://ashes-5-0.pages.dev",
  ];

  for (const origin of origins) {
    for (const method of ["GET", "HEAD", "POST"]) {
      const request = new Request(`${origin}${path}`, { method });
      const response = canonicalRedirect({ request, next: () => assert.fail(`Expected a redirect for ${request.url}`) });
      assert.equal(response.status, method === "POST" ? 308 : 301);
      assert.equal(response.headers.get("location"), `https://ashes-5-0.co.uk${path}`);
    }
  }
});

test("canonical requests, local development, and Pages previews continue to their handlers", () => {
  const response = new Response("normal response");
  for (const url of [
    "https://ashes-5-0.co.uk/",
    "http://localhost:8788/",
    "https://preview.ashes-5-0.pages.dev/",
  ]) {
    assert.equal(canonicalRedirect({ request: new Request(url), next: () => response }), response);
  }
});
