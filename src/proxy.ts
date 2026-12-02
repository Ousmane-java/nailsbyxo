import { NextResponse, type NextRequest } from "next/server";

/**
 * Version anglaise : /en/... affiche la même page que /... avec la langue "en".
 * La langue passe par l'en-tête x-lang (toujours réécrit ici, jamais celui du navigateur).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const headers = new Headers(request.headers);
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    headers.set("x-lang", "en");
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.rewrite(url, { request: { headers } });
  }
  headers.set("x-lang", "fr");
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next|api|admin|favicon.ico|.*\\.[a-z0-9]+$).*)"],
};
