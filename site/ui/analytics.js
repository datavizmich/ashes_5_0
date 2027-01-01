export function trackEvent(name, props = {}) {
  const record = {
    name,
    props,
    timestamp: Date.now(),
  };

  const eventLog = window.__ashesAnalyticsLog ?? [];
  eventLog.push(record);
  window.__ashesAnalyticsLog = eventLog.slice(-200);

  const counts = window.__ashesAnalyticsCounts ?? {};
  counts[name] = (counts[name] ?? 0) + 1;
  window.__ashesAnalyticsCounts = counts;

  window.dispatchEvent(new CustomEvent("ashes-analytics", { detail: record }));

  if (typeof window.plausible === "function") {
    window.plausible(name, { props });
  }

  if (typeof window.gtag === "function") {
    window.gtag("event", name, props);
  } else if (Array.isArray(window.dataLayer)) {
    window.dataLayer.push({ event: name, ...props });
  }
}

export function deviceCategory() {
  if (window.matchMedia("(max-width: 760px)").matches) return "mobile";
  if (window.matchMedia("(max-width: 1040px)").matches) return "tablet";
  return "desktop";
}
