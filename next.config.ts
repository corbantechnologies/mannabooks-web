import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The API's URLs end in "/". Keep them intact when the browser calls /api/backend/...
  skipTrailingSlashRedirect: true,
  // Sound and film files on a scoring stage go up to 100 MB (Scoring settings); Next.js cuts uploads off at 10 MB otherwise.
  experimental: { proxyClientMaxBodySize: "105mb" },
};

export default nextConfig;
