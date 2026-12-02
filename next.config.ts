import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Classic dynamic rendering: the admin edits everything, pages read fresh data.
  cacheComponents: false,
  experimental: {
    serverActions: { bodySizeLimit: "60mb" },
  },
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
