import type { NextConfig } from "next";
import { buildNumber, releaseDate, version } from "./package.json";

// Static pages only: every screen has to open offline, and the app has no server of its own.
const nextConfig: NextConfig = {
  output: "export",
  env: { NEXT_PUBLIC_APP_VERSION: version, NEXT_PUBLIC_BUILD_NUMBER: String(buildNumber), NEXT_PUBLIC_RELEASE_DATE: releaseDate },
};

export default nextConfig;
