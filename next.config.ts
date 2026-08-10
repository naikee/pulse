import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output for Docker deployments (ignored on Vercel)
  output: "standalone",

  // Multiple lockfiles exist under the home directory; pin tracing to this repo.
  outputFileTracingRoot: __dirname,

  reactStrictMode: true,

  typedRoutes: true,

  // Strict CSP is enforced via middleware headers; base config here.
  poweredByHeader: false,

  // Route caching defaults tuned for a social feed (see docs/architecture.md).
  // PPR (experimental.ppr) requires a canary build of Next.js — re-enable when
  // the project moves to canary; most routes already opt into streaming.
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: process.env.NEXT_PUBLIC_IMAGE_HOST ?? "pulse-media.s3.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "**.r2.dev",
      },
    ],
  },

  // Bundle-size friendly external packages
  serverExternalPackages: ["@prisma/client", "bullmq", "ioredis", "sharp"],

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
