export async function onRequestGet(context) {
  return Response.redirect(new URL("/about", context.request.url).href, 301);
}
