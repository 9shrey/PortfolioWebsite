import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Old single-page anchors and the chip site's section routes stay alive. /work is a page of its own now.
  async redirects() {
    return [
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/experience", destination: "/#experience", permanent: true },
      { source: "/contact", destination: "/#contact", permanent: true },
    ];
  },
};

export default nextConfig;
