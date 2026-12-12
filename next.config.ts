import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  // The local demo is served from the loopback origin in BETTER_AUTH_URL.
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { agentUpgrade: false },
  logging: { incomingRequests: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default config;
