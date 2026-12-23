import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  images: { unoptimized: true }, // sizes are made at upload time, so there is no per-request image bill
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  outputFileTracingExcludes: { "*": [".data/**", "public/demo/**"] },
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }, { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    ];
    const cache = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    return [{ source: "/(.*)", headers: base }, { source: "/fonts/:f*", headers: cache }, { source: "/demo/:f*", headers: cache }, { source: "/stickers/:f*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }];
  },
};
export default nextConfig;
