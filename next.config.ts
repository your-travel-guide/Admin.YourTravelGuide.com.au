import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Almost every admin page is dynamic: keep only a little in memory, as five apps share the server
  cacheMaxMemorySize: 8 * 1024 * 1024,
  // Load each page's code on its first visit instead of all of it at start-up
  experimental: { preloadEntriesOnStart: false },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
