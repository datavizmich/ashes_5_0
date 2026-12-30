import { CANONICAL_SITE_ORIGIN } from "../site/shared/site-config.js";

const canonicalUrl = new URL(CANONICAL_SITE_ORIGIN);
const alternateHostnames = new Set([
  `www.${canonicalUrl.hostname}`,
  "ashes-5-0.pages.dev",
]);

export function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  if (!alternateHostnames.has(url.hostname)) {
    return context.next();
  }

  url.protocol = canonicalUrl.protocol;
  url.hostname = canonicalUrl.hostname;
  url.port = canonicalUrl.port;

  const status = request.method === "GET" || request.method === "HEAD" ? 301 : 308;
  return Response.redirect(url, status);
}
