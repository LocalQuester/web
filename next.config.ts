import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [new URL('https://korean.visitkorea.or.kr/dgtourcard/upload/mbrb/**')],
  },
};

export default nextConfig;
