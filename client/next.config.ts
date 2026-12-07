import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In production, proxy API calls to the Express server so the session
  // cookie is first-party (set on the client's own domain).
  async rewrites() {
    const apiOrigin = process.env.API_ORIGIN;
    return apiOrigin
      ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }]
      : [];
  },
};

export default nextConfig;
