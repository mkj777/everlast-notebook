import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  // Beides wird in der nächsten Hauptversion von Next.js Standard. Von Anfang an
  // eingeschaltet, erspart es eine spätere Migration.
  cacheComponents: true,
  partialPrefetching: true,
  // Sonst legt `next dev` eine AGENTS.md an. Regeln für Agenten stehen nur in der CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Der Browser nimmt eine Datei nur als das, was im `Content-Type` steht. Gilt auch für gebaute Dateien, an
  // denen der Proxy nicht vorbeikommt. Die CSP setzt er, denn sie ist bei jeder Anfrage anders.
  headers: async () => [
    {
      source: "/:path*",
      headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
    },
  ],
  // pdf.js liest die CMaps erst zur Laufzeit, das erkennt der Build nicht von selbst.
  outputFileTracingIncludes: Object.fromEntries(
    [
      "/api/sources/\\[id\\]/process",
      "/api/sources/\\[id\\]/summary",
      "/api/notebooks/\\[id\\]/messages",
      "/notebooks/\\[id\\]",
    ].map((route) => [route, ["./node_modules/pdfjs-dist/cmaps/*"]]),
  ),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Was pdf.js im Browser nachlädt, siehe src/components/pdf/pdfjs.ts.
      "*.{bcmap,pfb,ttf,wasm}": {
        condition: { query: "?url" },
        type: "asset",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return nextConfig;
  // Nur `next dev` kennt `page.dev.tsx` als Seite. Im Produktions-Build fehlt die Route ganz.
  return {
    ...nextConfig,
    pageExtensions: ["dev.tsx", "tsx", "ts", "jsx", "js"],
  };
}
