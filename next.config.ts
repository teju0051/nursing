import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true, // silences the warning; use false if an existing route has issues
  async redirects() {
    return [
      {
        source: "/",
        destination: "/login",
        permanent: false, // 307 temporary redirect
      },
    ];
  },
  // ...keep any other existing options (images, etc.) here
};

export default nextConfig;
