import type { NextConfig } from "next";

// "www" and the plain address are different sites to a browser, so sign-ins would not carry over. Send everyone to one.
const site = new URL(process.env.SITE_URL || "http://localhost:3000");
const other = site.hostname.startsWith("www.") ? site.hostname.slice(4) : `www.${site.hostname}`;

const nextConfig: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  serverExternalPackages: ["mysql2"],
  images: { remotePatterns: [{ protocol: "https", hostname: "**.public.blob.vercel-storage.com" }] },
  // Hostinger blocks the loopback connections that Turbopack child processes need.
  experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
  turbopack: {
    root: __dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async redirects() {
    if (!site.hostname.includes(".")) return [];
    return [{ source: "/:path*", has: [{ type: "host", value: other }], destination: `${site.origin}/:path*`, permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
