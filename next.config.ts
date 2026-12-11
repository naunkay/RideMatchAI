import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components is disabled on purpose: every app page reads the local SQLite DB and the
  // language cookie per request, so plain dynamic rendering is simpler and avoids stale data.
  cacheComponents: false,
  // Hidden so the dev-only Next.js "N" menu does not appear in demo recordings.
  devIndicators: false,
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
