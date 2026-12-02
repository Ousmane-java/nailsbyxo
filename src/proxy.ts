import { NextResponse, type NextRequest } from "next/server";

/**
 * Version anglaise : /en/... affiche la même page que /... avec la langue "en".
 * La langue passe par l'en-tête x-lang (toujours réécrit ici, jamais celui du navigateur).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const headers = new Headers(request.headers);

  // Rideau d'intro : à la 1re ouverture de l'accueil dans la visite (vraie page, pas un préchargement)
  const isHome = pathname === "/" || pathname === "/en";
  const isDocument = request.headers.get("sec-fetch-dest") === "document" && !request.headers.has("rsc");
  const intro = isHome && isDocument && !request.cookies.has("xo_intro");
  headers.set("x-intro", intro ? "1" : "0");

  let response: NextResponse;
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    headers.set("x-lang", "en");
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    response = NextResponse.rewrite(url, { request: { headers } });
  } else {
    headers.set("x-lang", "fr");
    response = NextResponse.next({ request: { headers } });
  }
  // Cookie de session (effacé à la fermeture du navigateur) : pas de 2e rideau pendant la visite
  if (intro) response.cookies.set("xo_intro", "1", { path: "/", sameSite: "lax" });
  return response;
}

export const config = {
  matcher: ["/((?!_next|api|admin|favicon.ico|.*\\.[a-z0-9]+$).*)"],
};
