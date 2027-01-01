import { publicPageKeyForPath } from "../shared/public-pages.js";
import { deviceCategory, trackEvent } from "./analytics.js";
import { initFeedback } from "./feedback.js";
import { initSiteNav } from "./site-nav.js";

const pageKey = publicPageKeyForPath(location.pathname);
const track = (name, props = {}) => trackEvent(name, {
  mode: "classic",
  competition: "ashes",
  device_category: deviceCategory(),
  challenge_type: "solo",
  completion_stage: "home",
  ...props,
});

initSiteNav(document.querySelector("[data-site-nav]"), () => ({ pageKey }));
initFeedback(() => ({
  pageUrl: document.querySelector('link[rel="canonical"]').href,
  mode: "classic",
}));
document.body.dataset.view = "home";
document.body.classList.add("app-ready");
track("landing_view", { page: pageKey || "unknown" });

const root = document.querySelector('[data-home-view][data-daily-hub="true"]');
if (root) {
  const [{ initDailyHub }, { initRetention }, { loadOrCreateDailyParticipantId }] = await Promise.all([
    import("./daily-hub.js?v=progress"),
    import("./retention.js?v=cricket-quiz"),
    import("../shared/participant.js"),
  ]);
  const participantId = loadOrCreateDailyParticipantId();
  initDailyHub({ root, participantId, track });
  initRetention({ root, participantId, track: trackEvent });
}
