import path from "node:path";
import type { NextConfig } from "next";

// The repository around this folder has its own lockfile, so Next must be told where this project starts.
const root = path.join(import.meta.dirname, "../..");

/** The same on every answer. The content security policy changes per request, so src/proxy.ts sends that one. */
const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "same-origin",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  // Browsers ignore this one on plain http, so local use is not affected.
  "strict-transport-security": "max-age=31536000",
};

const config: NextConfig = {
  headers: async () => [
    { source: "/:path*", headers: Object.entries(SECURITY_HEADERS).map(([key, value]) => ({ key, value })) },
  ],
  poweredByHeader: false,
  // Without these two, `next dev` writes an AGENTS.md into the folder. CI and Dependabot watch for upgrades.
  agentRules: false,
  experimental: { agentUpgrade: false },
  typedRoutes: true,
  transpilePackages: ["@invest/core", "@invest/db", "@invest/finance", "@invest/providers"],
  // PGlite loads its WebAssembly from its own folder, so it must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingRoot: root,
  outputFileTracingIncludes: { "/**": ["../../node_modules/@electric-sql/pglite/dist/*.{wasm,data}"] },
  turbopack: { root },
};

export default config;
