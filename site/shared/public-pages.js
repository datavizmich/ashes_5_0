import { CANONICAL_SITE_ORIGIN } from "./site-config.js";

export const SITE_SOCIAL_IMAGE_URL = `${CANONICAL_SITE_ORIGIN}/social/daily-cricket.png`;

export const PUBLIC_PAGE_DEFS = {
  home: {
    key: "home",
    path: "/",
    title: "Daily Cricket Games: Ashes and World Cup | Ashes 5-0",
    description:
      "Play free Ashes and World Cup daily cricket challenges. Make four picks, complete your XI and play one Test or ODI. No account required.",
  },
  ashes: {
    key: "ashes",
    path: "/ashes",
    title: "Build a Full Ashes XI | Ashes 5-0",
    description:
      "Build a full Ashes XI from historic squads. Draft in Classic mode with ratings visible or Memory mode with ratings hidden, then simulate a five-Test series.",
  },
  daily: {
    key: "daily",
    path: "/daily",
    title: "Daily Ashes Cricket Game | Ashes 5-0",
    description:
      "Play today's shared Ashes Daily Challenge. Seven players are locked in, everyone gets the same four-player draft, and your first ranked attempt sets your result.",
  },
  cricketQuiz: {
    key: "cricketQuiz",
    path: "/cricket-quiz",
    title: "Daily Cricket Quiz & Historic Cricket Trivia | Ashes 5-0",
    description: "Guess today’s Mystery Cricketer and discover the story behind the answer. Play free Ashes, World Cup and cricket history trivia every day.",
  },
  cricketQuizArchive: {
    key: "cricketQuizArchive",
    path: "/cricket-quiz/archive",
    title: "Cricket Quiz Archive | Ashes & World Cup Trivia",
    description: "Search past Cricket Quiz questions by competition and difficulty. Test your knowledge of the Ashes, the World Cup and historic cricket moments.",
  },
  challenge: {
    key: "challenge",
    path: "/challenge",
    title: "Challenge a Friend | Ashes 5-0",
    description:
      "Build a historic Ashes XI, send a private challenge link, and see whether a friend can draft a stronger side over a five-Test series.",
  },
  leaderboard: {
    key: "leaderboard",
    path: "/leaderboard",
    title: "Community Picks | Ashes 5-0",
    description:
      "See which Ashes players are selected most often in full Ashes drafts and friend challenges.",
  },
  worldCupDaily: {
    key: "worldCupDaily",
    path: "/world-cup/daily",
    title: "Daily World Cup Cricket Game | Ashes 5-0",
    description:
      "Play today's shared World Cup Daily Challenge. Seven players are locked in, everyone gets the same four-player ODI draft, and your first ranked attempt sets your result.",
  },
  worldCupLeaderboard: {
    key: "worldCupLeaderboard",
    path: "/world-cup/leaderboard",
    title: "World Cup Community Picks | Ashes 5-0",
    description:
      "See which World Cup ODI players are selected most often in full World Cup drafts.",
  },
  howToPlay: {
    key: "howToPlay",
    path: "/how-to-play",
    title: "How to Play | Ashes 5-0",
    description:
      "Learn how Classic, Memory, Daily Challenge, Challenge a Friend, and World Cup mode work in Ashes 5-0.",
  },
  about: {
    key: "about",
    path: "/about",
    title: "About | Ashes 5-0",
    description:
      "About Ashes 5-0, a fan-made cricket game using past Ashes and World Cup squads.",
  },
  feedback: {
    key: "feedback",
    path: "/feedback",
    title: "Feedback | Ashes 5-0",
    description:
      "Share bugs, ideas, and data corrections for Ashes 5-0, including feedback on ratings, copy, and the drafting experience.",
  },
  worldCup: {
    key: "worldCup",
    path: "/world-cup",
    title: "World Cup ODI XI | Ashes 5-0",
    description:
      "Build a World Cup ODI XI from historic tournament squads, then play through the group stage and knockout rounds.",
  },
};

const PUBLIC_PAGE_ENTRIES = Object.values(PUBLIC_PAGE_DEFS);

export function canonicalUrlForPageKey(pageKey) {
  const page = PUBLIC_PAGE_DEFS[pageKey] ?? null;
  return page ? new URL(page.path, CANONICAL_SITE_ORIGIN).href : `${CANONICAL_SITE_ORIGIN}/`;
}

export function publicPageKeyForPath(pathname) {
  const normalized = String(pathname ?? "/").replace(/\/+$/u, "") || "/";
  const match = PUBLIC_PAGE_ENTRIES.find((page) => page.path === normalized);
  return match?.key ?? null;
}

export function publicPageDefForPath(pathname) {
  const pageKey = publicPageKeyForPath(pathname);
  return pageKey ? PUBLIC_PAGE_DEFS[pageKey] : null;
}

export function allIndexablePublicPages() {
  return PUBLIC_PAGE_ENTRIES.map((page) => ({
    ...page,
    canonical: canonicalUrlForPageKey(page.key),
  }));
}
