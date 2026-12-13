import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * OWNER: lead.
 * - cacheComponents/partialPrefetching are intentionally OFF (see docs/decisions.md D-004).
 * - NEXT_DIST_DIR lets parallel sessions run their own dev servers without sharing `.next`
 *   (e.g. NEXT_DIST_DIR=.next-platform PORT=3003 npm run dev).
 */
const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  // Sessions and the render service load dev servers via 127.0.0.1; allow HMR from it.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["better-sqlite3", "sharp", "gltf-validator"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // Minimal CSP that needs no nonces (QA-041); script/style sources stay default until a nonce pipeline exists.
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
export default withNextIntl(nextConfig);
