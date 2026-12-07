import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["playwright", "playwright-core", "@sparticuz/chromium", "sharp"],
};

export default nextConfig;
