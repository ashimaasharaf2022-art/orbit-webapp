import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow local network access during development
  allowedDevOrigins: ["192.168.56.1"],

  // Existing Server Actions configuration
  experimental: {
    serverActions: {
      bodySizeLimit: "15mb",
    },
  },
};

export default nextConfig;