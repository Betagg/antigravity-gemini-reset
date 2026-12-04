import { NextResponse, type NextRequest } from "next/server";
import { contentPath } from "@/lib/content-navigation";
import { geminiResetPath } from "@/lib/guide-paths.mjs";
import { languages, type Language } from "@/lib/i18n";

export function proxy(request: NextRequest) {
  const url = request.nextUrl;
  if (request.method === "GET" || request.method === "HEAD") {
    const aliasHost = ["www.reset.example", "legacy.reset.example"].includes(url.hostname);
    const origin = aliasHost ? "https://reset.example" : url.origin;
    const legacyGeminiGuide = url.pathname.match(/^(?:\/([^/]+))?\/guides\/gemini-reset\/?$/);
    const legacyLanguage = legacyGeminiGuide?.[1] ?? "en";
    if (legacyGeminiGuide && Object.hasOwn(languages, legacyLanguage)) {
      const path = contentPath(legacyLanguage as Language, geminiResetPath);
      return NextResponse.redirect(new URL(`${path}${url.search}`, origin), 308);
    }
    if (aliasHost) {
      return NextResponse.redirect(new URL(`${url.pathname}${url.search}`, origin), 308);
    }
    if (url.pathname === "/en" || url.pathname.startsWith("/en/")) {
      return NextResponse.redirect(new URL(`${url.pathname.replace(/^\/en(?=\/|$)/, "") || "/"}${url.search}`, url.origin), 308);
    }
  }
  const segment = url.pathname.split("/")[1];
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-site-language", Object.hasOwn(languages, segment) ? segment : "en");
  const advertising = /(?:^|\/)advertise(?:\/|$)/.test(url.pathname);
  const privatePage = advertising && (url.searchParams.has('session_id') || url.pathname.endsWith('/manage'));
  requestHeaders.set('x-site-private-page', privatePage ? 'true' : 'false');
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (advertising) {
    response.headers.set('Cache-Control', 'private, no-store');
    response.headers.set('Referrer-Policy', 'same-origin');
  }
  return response;
}

export const config = { matcher: ["/", "/:lang", "/faq", "/:lang/faq", "/guides/:path*", "/community-reports", "/:lang/guides/:path*", "/:lang/community-reports", "/gemini-reset", "/:lang/gemini-reset", "/gemini-pricing", "/:lang/gemini-pricing", '/advertise/:path*', '/:lang/advertise/:path*'] };
