import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép thiết bị khác trong mạng LAN mở bản dev qua IP (vd: http://192.168.1.10:3000)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  /* config options here */
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
