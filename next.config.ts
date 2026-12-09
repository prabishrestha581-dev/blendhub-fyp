import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

const localIPs = Object.values(networkInterfaces())
  .flat()
  .filter(
    (network) =>
      network &&
      network.family === "IPv4" &&
      !network.internal,
  )
  .map((network) => network!.address);

const nextConfig: NextConfig = {
  allowedDevOrigins:
    process.env.NODE_ENV === "development"
      ? localIPs
      : [],

  experimental: {
    agentFeedback: true,
    serverActions: {
      bodySizeLimit: "3mb",
    },
  },

  cacheComponents: true,
  partialPrefetching: true,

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