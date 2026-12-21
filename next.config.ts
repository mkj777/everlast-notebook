import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Beides wird in der nächsten Hauptversion von Next.js Standard. Von Anfang an
  // eingeschaltet, erspart es eine spätere Migration.
  cacheComponents: true,
  partialPrefetching: true,
  // Sonst legt `next dev` eine AGENTS.md an. Regeln für Agenten stehen nur in der CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
