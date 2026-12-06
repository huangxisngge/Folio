import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.198.1"],
  serverExternalPackages: [
    "cmu-pronouncing-dictionary",
    "jsdom",
    "mammoth",
    "unpdf",
  ],
};

export default nextConfig;
