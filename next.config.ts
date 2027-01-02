import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["playwright", "playwright-core", "@sparticuz/chromium", "sharp"],
  // The packed Chromium binary is read from disk at runtime, so file tracing misses it.
  outputFileTracingIncludes: {
    "/api/generate/kit": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/generate/check": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/generate/export": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/admin/evaluate": ["./node_modules/@sparticuz/chromium/bin/**", "./lib/eval/assets/**"],
    "/api/runner/profile": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/runner/kit": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/runner/visuals": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/runner/remix": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/api/generate/visuals": ["./node_modules/@sparticuz/chromium/bin/**"],
  },
  async headers() {
    return [
      {
        // Every response, including files. A later public page would need its own exception.
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
