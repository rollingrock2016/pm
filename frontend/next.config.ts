import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig =>
  phase === PHASE_DEVELOPMENT_SERVER
    ? {
        // A static export cannot have rewrites, so it is only for the build.
        rewrites: async () => [
          {
            source: "/api/:path*",
            destination: "http://127.0.0.1:8000/api/:path*",
          },
        ],
        // The default is 30 seconds, but the AI can take two minutes.
        experimental: { proxyTimeout: 130_000 },
      }
    : { output: "export" };

export default nextConfig;
