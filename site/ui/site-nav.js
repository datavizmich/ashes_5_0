function activeNavKey(pageKey) {
  if (pageKey === "leaderboard" || pageKey === "worldCupLeaderboard") return "leaderboard";
  if (pageKey === "worldCup" || pageKey === "ashes" || pageKey === "challenge") return "draft";
  if (pageKey === "home" && window.location.hash === "#draft-modes") return "draft";
  return pageKey;
}

export function initSiteNav(nav, getPage = () => ({})) {
  const toggle = nav.querySelector("[data-nav-toggle]");
  const links = [...nav.querySelectorAll("[data-nav-link]")];
  const mobile = window.matchMedia("(max-width: 760px)");

  function setOpen(open) {
    nav.dataset.open = String(open);
    toggle.setAttribute("aria-expanded", String(open));
  }

  function render() {
    const { pageKey, leaderboardHref } = getPage();
    const active = activeNavKey(pageKey);
    nav.hidden = false;
    for (const link of links) {
      if (link.dataset.navLink === "leaderboard" && leaderboardHref) link.href = leaderboardHref;
      if (link.dataset.navLink === active) {
        link.setAttribute("aria-current", pageKey === "home" && active === "draft" ? "location" : "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
    if (!mobile.matches) setOpen(false);
  }

  toggle.addEventListener("click", () => setOpen(nav.dataset.open !== "true"));
  links.forEach(link => link.addEventListener("click", () => setOpen(false)));
  window.addEventListener("keydown", event => {
    if (event.key !== "Escape" || nav.dataset.open !== "true") return;
    if (nav.contains(document.activeElement)) toggle.focus();
    setOpen(false);
  });
  window.addEventListener("hashchange", render);
  mobile.addEventListener("change", render);
  render();
  return render;
}
