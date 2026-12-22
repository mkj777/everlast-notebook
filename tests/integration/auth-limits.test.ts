import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

/**
 * Supabase Auth begrenzt Anfragen pro IP. Lokal ist das aus, deshalb steht hier ein Stellvertreter, der wie
 * in der Doku zählt: nach `Sb-Forwarded-For`, aber nur zusammen mit dem geheimen Schlüssel. Sonst zählt die
 * IP des Aufrufers, und das ist für alle Nutzer dieselbe: unser Server.
 * https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding
 */
const LIMIT = 30;
const SECRET = "sb_secret_test";
const SERVER_IP = "203.0.113.1";

let supabase: Server;
let requests: Map<string, number>;

beforeEach(async () => {
  requests = new Map();
  supabase = createServer((request, response) => {
    const forwarded = request.headers["sb-forwarded-for"];
    const ip =
      request.headers.apikey === SECRET && forwarded
        ? String(forwarded)
        : SERVER_IP;
    const count = (requests.get(ip) ?? 0) + 1;
    requests.set(ip, count);
    response.writeHead(count > LIMIT ? 429 : 400, {
      "content-type": "application/json",
    });
    response.end(JSON.stringify({ code: "refused", message: "refused" }));
  });
  await new Promise<void>((done) => supabase.listen(0, "127.0.0.1", done));
  const { port } = supabase.address() as AddressInfo;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", `http://127.0.0.1:${port}`);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SUPABASE_SECRET_KEY", SECRET);
  // supabase-js schreibt jede abgelehnte Erneuerung ins Log.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  supabase.close();
});

/** Ein erfundenes Cookie mit abgelaufener Session. Der Server versucht, sie zu erneuern. */
function visit(ip: string) {
  const session = {
    access_token: "x.y.z",
    refresh_token: "erfunden",
    expires_at: 1,
    user: {},
  };
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  const cookie = ["sb-127-auth-token", "__Host-session"]
    .map((name) => `${name}=${value}`)
    .join("; ");
  return proxy(
    new NextRequest("http://localhost/api/neu", {
      headers: { cookie, "x-forwarded-for": ip },
    }),
  );
}

it("erfundene Sessions verbrauchen nur das Limit ihrer eigenen IP", async () => {
  await Promise.all(
    Array.from({ length: LIMIT + 10 }, () => visit("198.51.100.7")),
  );
  await visit("198.51.100.8");
  expect(Object.fromEntries(requests)).toEqual({
    "198.51.100.7": LIMIT + 10,
    "198.51.100.8": 1,
  });
});
