import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/audio": ["./vendor/ffprobe/linux-x64/*"],
  },
};

export default nextConfig;
