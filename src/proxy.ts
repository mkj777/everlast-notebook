import { NextResponse, type NextRequest } from "next/server";
import type { SetAllCookies } from "@supabase/ssr";
import { clientIp } from "@/app/client-ip";
import {
  contentSecurityPolicy,
  NONCE_HEADER,
} from "@/app/content-security-policy";
import { SupabaseAuth } from "@/modules/identity/infrastructure/supabase-auth";

const LOGIN = "/login";
const HOME = "/";
const LANDING = "/landing";
const ROBOTS = "/robots.txt";

/**
 * Erneuert die Session und lässt ohne sie nur die Landingpage, die Login-Seite und die `robots.txt` durch. Eine
 * neue Seite oder API-Route ist damit geschützt, ohne dass jemand daran denken muss.
 */
export async function proxy(request: NextRequest) {
  if (isFromOtherSite(request))
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const changed: Parameters<SetAllCookies>[0] = [];
  const auth = new SupabaseAuth(
    {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        // In den Request für die Seite dahinter, in die Antwort für den Browser.
        for (const { name, value } of items) request.cookies.set(name, value);
        changed.push(...items);
      },
    },
    clientIp(request.headers),
  );

  const signedIn = (await auth.currentUser()) !== null;
  const nonce = crypto.randomUUID();
  const policy = contentSecurityPolicy(nonce);
  // In den Request für Next.js und den Auftakt, in die Antwort für den Browser.
  request.headers.set(NONCE_HEADER, nonce);
  request.headers.set("Content-Security-Policy", policy);
  const response = respond(request, signedIn);
  response.headers.set("Content-Security-Policy", policy);
  for (const { name, value, options } of changed)
    response.cookies.set(name, value, options);
  // Weder CDN noch Browser heben etwas auf. Sonst zeigt der Zurück-Button nach dem Logout die alte Seite.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * SameSite=Lax schickt das Cookie auch mit, wenn die Anfrage von einer anderen Subdomain kommt. Server
 * Actions prüft Next.js selbst, Route Handler nicht. Der Header fehlt nur außerhalb von Browsern, und dort
 * gibt es kein fremdes Cookie zu missbrauchen.
 */
function isFromOtherSite({ method, headers }: NextRequest) {
  const site = headers.get("sec-fetch-site") ?? "same-origin";
  return !["GET", "HEAD"].includes(method) && site !== "same-origin";
}

function respond(request: NextRequest, signedIn: boolean) {
  const { pathname } = request.nextUrl;
  // Umschreiben statt weiterleiten: Die Adresse bleibt `/`, und die Startseite muss nichts entscheiden. Sie ist
  // mit Session sofort da, ohne dass vorher die Landingpage aufblitzt.
  if (!signedIn && isReadingHome(request))
    return NextResponse.rewrite(new URL(LANDING, request.url), { request });
  if (!signedIn && ![LOGIN, ROBOTS].includes(pathname)) {
    return pathname === "/api" || pathname.startsWith("/api/")
      ? NextResponse.json({ error: "unauthorized" }, { status: 401 })
      : redirectTo(LOGIN, request);
  }
  if (
    signedIn &&
    [LOGIN, LANDING].includes(pathname) &&
    request.method === "GET"
  ) {
    return redirectTo(HOME, request);
  }
  return NextResponse.next({ request });
}

/**
 * Nur Lesen: Die Landingpage schickt nichts ab. Läuft auf der Startseite die Session ab, führt die nächste
 * Aktion deshalb weiter zum Login.
 */
function isReadingHome({ method, nextUrl }: NextRequest) {
  return nextUrl.pathname === HOME && ["GET", "HEAD"].includes(method);
}

/** 303, damit der Browser aus einem POST ein GET macht und keine Formulardaten weiterschickt. */
function redirectTo(path: string, request: NextRequest) {
  return NextResponse.redirect(new URL(path, request.url), 303);
}

export const config = {
  // Nur die gebauten Dateien sind frei. Keine Ausnahme nach Dateiendung: Sonst wäre auch
  // /api/quellen/bericht.png frei.
  matcher: "/((?!_next/static/).*)",
};
