import type { NextConfig } from "next";

// Static pages only: every screen has to open offline, and the app has no server of its own.
const nextConfig: NextConfig = {
  output: "export",
};

export default nextConfig;
