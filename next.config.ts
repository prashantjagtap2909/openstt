import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // OpenSTT is a fully static, frontend-only app: no API routes, no server data.
  output: "export",
  trailingSlash: true,
  // Set NEXT_PUBLIC_BASE_PATH=/open-stt only for sub-path hosting
  // (e.g. a GitHub Pages project site). Empty/unset = serve from root
  // (local dev, Cloudflare Workers, custom domain).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  assetPrefix: process.env.NEXT_PUBLIC_BASE_PATH || "",
  images: { unoptimized: true },
};

export default nextConfig;
