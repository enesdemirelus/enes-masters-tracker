import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Requests pass through middleware (auth); default 10 MB would truncate
    // a 10 MB PDF upload plus its multipart overhead.
    middlewareClientMaxBodySize: "12mb",
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.logo.dev',
      },
    ],
  },
};

export default nextConfig;
